// v4 session cleanup center: inventory (scan), plan, execute and durable history.
//
// Safety model:
// - scan/plan are read-only and only produce evidence;
// - plan ids are opaque, expiring, single-use capability tokens bound to the
//   scanned rows (tier + sha256) and explicit selected sessions/files/ledgers;
// - execute never trusts the cached scan: it rescans from disk/state, rejects
//   any mismatch or incomplete scan before the first side effect, purges
//   trashed sessions through the injected existing purge path, and re-lstats +
//   re-hashes every workspace file immediately before unlinking it;
// - orphan rewind ledgers are removed only when explicitly selected, only
//   after their group's selected file cleanup succeeded, and only for the
//   exact directory strictly under the rewind root.
import { createHash, randomUUID } from 'node:crypto'
import { spawn as spawnProcess } from 'node:child_process'
import { lstat, mkdir, readFile, readdir, realpath, rename, rm, stat, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { analyzeTrashArtifacts, defaultRewindDir, loadRewindIndex, verifyCleanupTarget, MAX_CLEANUP_FILES } from './trash-artifacts.js'

export const CLEANUP_HISTORY_FILE = 'cleanup-history.json'
export const HISTORY_LIMIT = 100
export const SCAN_TTL_MS = 10 * 60 * 1000
export const PLAN_TTL_MS = 10 * 60 * 1000

function errText(e) { return String((e && (e.message || e.code)) || e) }
function pathKey(value) { const s = String(value); return process.platform === 'win32' ? s.toLowerCase() : s }
function normalizeKey(p) { const s = String(p); return process.platform === 'win32' ? s.toLowerCase() : s }

export function isSafeSessionId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 200 && !/[\\/\0]/.test(value) && value !== '.' && value !== '..'
}

export function defaultStateDir(env = process.env) {
  if (env.DSH_SESSIONS_MANAGER_STAR_DIR) return resolve(env.DSH_SESSIONS_MANAGER_STAR_DIR)
  return join(resolve(env.DSH_HOME || join(homedir(), '.dsh')), 'sessions-manager')
}

export function defaultTrashDir(env = process.env) {
  if (env.DSH_SESSIONS_MANAGER_TRASH_DIR) return resolve(env.DSH_SESSIONS_MANAGER_TRASH_DIR)
  return join(resolve(env.DSH_HOME || join(homedir(), '.dsh')), 'sessions-manager-trash')
}

// Projection cache falls back to the stock DSH layout. An explicit override is
// available for tests; DSH_HOME is honoured for both.
export function defaultProjCacheDir(env = process.env) {
  if (env.DSH_SESSIONS_MANAGER_PROJCACHE_DIR) return resolve(env.DSH_SESSIONS_MANAGER_PROJCACHE_DIR)
  return join(resolve(env.DSH_HOME || join(homedir(), '.dsh')), 'storages', 'session_projcache', 'sessions')
}

function normalizeTrashStore(raw) {
  if (Array.isArray(raw)) return { items: raw }
  if (!raw || typeof raw !== 'object') throw new Error('回收站索引格式无效')
  if (raw.items !== undefined && !Array.isArray(raw.items)) throw new Error('回收站索引 items 格式无效')
  return { items: Array.isArray(raw.items) ? raw.items : [] }
}

export async function defaultReadTrash(trashDir = defaultTrashDir()) {
  let text
  try { text = await readFile(join(trashDir, 'index.json'), 'utf8') } catch (e) {
    if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) return { items: [] }
    throw new Error('无法读取回收站索引：' + errText(e))
  }
  let raw
  try { raw = JSON.parse(text) } catch (e) { throw new Error('回收站索引损坏：' + errText(e)) }
  return normalizeTrashStore(raw)
}

// Orphan metadata comes ONLY from the official projection cache file for that
// session id. Missing metadata yields nulls (and therefore protected rows);
// nothing is ever inferred from the path or directory name.
export async function readProjectionMeta(sid, { projcacheDir = defaultProjCacheDir() } = {}) {
  const warnings = []
  if (!isSafeSessionId(sid)) return { title: null, cwd: null, warnings }
  const file = join(projcacheDir, sid + '.json')
  let text
  try { text = await readFile(file, 'utf8') } catch (e) {
    if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) return { title: null, cwd: null, warnings }
    warnings.push('无法读取投影缓存 ' + file + '：' + errText(e))
    return { title: null, cwd: null, warnings }
  }
  let raw
  try { raw = JSON.parse(text) } catch (e) {
    warnings.push('投影缓存解析失败 ' + file + '：' + errText(e))
    return { title: null, cwd: null, warnings }
  }
  const rec = raw && typeof raw === 'object'
    ? (raw.record && typeof raw.record === 'object' ? raw.record : raw)
    : null
  if (!rec) { warnings.push('投影缓存格式无效 ' + file); return { title: null, cwd: null, warnings } }
  const pick = (...vals) => vals.find((v) => typeof v === 'string' && v.length > 0) || null
  const rowVal = (v) => (typeof v === 'string' ? v : (v && typeof v === 'object' && typeof v.val === 'string' ? v.val : null))
  const cwd = pick(rec.identity && rec.identity.cwd, rec.cwd, rec.header && rec.header.cwd, rec.values && rec.values.cwd)
  const title = pick(
    rowVal(rec.rows && rec.rows.title),
    rec.title,
    rowVal(rec.values && rec.values.title),
    rec.header && rec.header.title,
  )
  return { title, cwd, warnings }
}

function cleanupError(message, code, status = 409) {
  const error = new Error(message)
  error.status = status
  error.code = code
  return error
}
function invalid(message) { return cleanupError(message, 'DSM_CLEANUP_INVALID', 400) }
function stale(message) { return cleanupError(message, 'DSM_CLEANUP_PLAN_STALE', 409) }

function parseSessionIdArray(value, name) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw invalid(name + ' 必须是数组')
  const out = []
  const seen = new Set()
  for (const v of value) {
    if (!isSafeSessionId(v)) throw invalid(name + ' 包含无效的会话 ID')
    if (seen.has(v)) throw invalid(name + ' 包含重复项')
    seen.add(v)
    out.push(v)
  }
  return out
}

// Validate the exact rewind ledger directory. It must be a real directory
// (never a symlink/junction), named by a safe session id, and its canonical
// parent must be the canonical rewind root.
async function validateLedgerDir(rewindRoot, sid) {
  if (!isSafeSessionId(sid)) return { ok: false, reason: 'invalid' }
  const root = resolve(rewindRoot)
  const dir = resolve(join(root, sid))
  if (dirname(dir) !== root || basename(dir) !== sid) return { ok: false, reason: 'invalid' }
  let st
  try { st = await lstat(dir) } catch (e) {
    if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) return { ok: false, reason: 'gone' }
    return { ok: false, reason: 'failed', error: errText(e) }
  }
  if (!st.isDirectory() || st.isSymbolicLink()) return { ok: false, reason: 'not-directory', error: '账本路径不是普通目录' }
  let rootReal, dirReal
  try { rootReal = await realpath(root); dirReal = await realpath(dir) } catch (e) { return { ok: false, reason: 'failed', error: errText(e) } }
  if (normalizeKey(dirname(dirReal)) !== normalizeKey(rootReal) || normalizeKey(basename(dirReal)) !== normalizeKey(sid)) {
    return { ok: false, reason: 'outside', error: '账本目录解析后越出 rewind 根目录' }
  }
  return { ok: true, dir }
}

// Legacy single-session / purge-many artifact cleanup runner. Kept behavior
// compatible with the old summary shape, but unlike the pre-v4 code it calls
// verifyCleanupTarget (lstat + realpath + fresh sha256) immediately before each
// unlink instead of trusting the analysis hash from before the session purge.
export async function runLegacyArtifactCleanup(plan, deps = {}) {
  const summary = { requested: plan.length, removed: 0, skipped: 0, failed: 0, items: [] }
  let processed = 0
  try {
    if (!plan.length) return summary
    const readTrash = deps.readTrash || defaultReadTrash
    const analyze = deps.analyze || analyzeTrashArtifacts
    const rewindRoot = deps.rewindRoot || defaultRewindDir()
    const verify = deps.verify || verifyCleanupTarget
    const unlinkFile = deps.unlink || unlink
    const store = normalizeTrashStore(await readTrash())
    const remaining = new Set(store.items.map((t) => String(t.sessionId)))
    const doneSessions = [...new Set(plan.map((p) => p.sessionId).filter((sid) => !remaining.has(sid)))]
    const fresh = await analyze({
      sessions: doneSessions.map((sid) => {
        const item = plan.find((p) => p.sessionId === sid)
        return { sessionId: sid, title: item.title, cwd: item.cwd }
      }),
      rewindRoot,
    })
    const rows = new Map()
    for (const s of fresh.sessions) for (const f of s.files) rows.set(s.sessionId + '\0' + pathKey(f.path), f)
    for (let i = 0; i < plan.length; i++) {
      processed = i + 1
      const item = plan[i]
      const base = { sessionId: item.sessionId, path: item.path, name: item.name }
      if (remaining.has(item.sessionId)) { summary.skipped++; summary.items.push({ ...base, status: 'skipped', reason: 'session-not-purged' }); continue }
      const row = rows.get(item.sessionId + '\0' + pathKey(item.path))
      if (!row || row.allowed !== true || !row.sha256) { summary.skipped++; summary.items.push({ ...base, status: 'skipped', reason: row ? row.reason : 'ledger-unavailable' }); continue }
      if (row.sha256 !== item.sha256) { summary.skipped++; summary.items.push({ ...base, status: 'skipped', reason: 'changed' }); continue }
      let check
      try { check = await verify({ path: row.path, workspace: item.cwd, expectedSha256: item.sha256 }) } catch (e) { check = { ok: false, reason: 'unreadable' } }
      if (!check.ok) { summary.skipped++; summary.items.push({ ...base, status: 'skipped', reason: check.reason || 'unreadable' }); continue }
      try { await unlinkFile(row.path) } catch (e) {
        if (e && e.code === 'ENOENT') { summary.skipped++; summary.items.push({ ...base, status: 'skipped', reason: 'gone' }) }
        else { summary.failed++; summary.items.push({ ...base, status: 'failed', reason: 'unlink-failed', error: String((e && e.message) || e) }) }
        continue
      }
      summary.removed++
      summary.items.push({ ...base, status: 'removed' })
    }
  } catch (e) {
    for (let i = processed; i < plan.length; i++) {
      const item = plan[i]
      summary.failed++
      summary.items.push({ sessionId: item.sessionId, path: item.path, name: item.name, status: 'failed', reason: 'cleanup-error', error: String((e && e.message) || e) })
    }
  }
  return summary
}

export function createCleanupCenter(options = {}) {
  const rewindRoot = resolve(options.rewindRoot || defaultRewindDir())
  const projcacheDir = options.projcacheDir || defaultProjCacheDir()
  const stateDir = options.stateDir || defaultStateDir()
  const historyFile = options.historyFile || join(stateDir, CLEANUP_HISTORY_FILE)
  const historyLimit = Number.isInteger(options.historyLimit) && options.historyLimit > 0 ? options.historyLimit : HISTORY_LIMIT
  const now = typeof options.now === 'function' ? options.now : () => Date.now()
  const scanTtlMs = Number.isFinite(options.scanTtlMs) ? Number(options.scanTtlMs) : SCAN_TTL_MS
  const planTtlMs = Number.isFinite(options.planTtlMs) ? Number(options.planTtlMs) : PLAN_TTL_MS
  const readTrash = options.readTrash || (async () => defaultReadTrash(options.trashDir || defaultTrashDir()))
  const listLiveSessionIds = options.listLiveSessionIds || (async () => [])
  const purgeSession = options.purgeSession || (async () => { throw new Error('未配置会话彻底删除通道') })
  const removeLedgerDir = options.removeLedgerDir || (async (dir) => { await rm(dir, { recursive: true, force: false }) })
  const unlinkFile = options.unlinkFile || unlink
  const platform = options.platform || process.platform
  const spawnImpl = typeof options.spawnImpl === 'function' ? options.spawnImpl : spawnProcess

  const scans = new Map()
  const plans = new Map()
  let activeExecution = false

  function prune() {
    const t = now()
    for (const [id, s] of scans) if (t >= s.expiresAt) scans.delete(id)
    for (const [id, p] of plans) if (p.state !== 'executing' && t >= p.expiresAt) plans.delete(id)
    while (scans.size > 24) {
      const oldest = [...scans.values()].sort((a, b) => a.createdAt - b.createdAt)[0]
      if (!oldest) break
      scans.delete(oldest.result.scanId)
    }
    while (plans.size > 256) {
      const candidate = [...plans.values()].filter((p) => p.state !== 'executing').sort((a, b) => a.createdAt - b.createdAt)[0]
      if (!candidate) break
      plans.delete(candidate.planId)
    }
  }

  // ---- History ------------------------------------------------------------
  async function history() {
    let text
    try { text = await readFile(historyFile, 'utf8') } catch (e) {
      if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) return { ok: true, items: [] }
      return { ok: true, items: [], warning: '清理历史无法读取：' + errText(e) }
    }
    let parsed
    try { parsed = JSON.parse(text) } catch (e) { return { ok: true, items: [], warning: '清理历史已损坏：' + errText(e) } }
    if (!Array.isArray(parsed)) return { ok: true, items: [], warning: '清理历史格式无效' }
    // Bound reads as well as appends: an older or externally edited file must
    // never make the API return more than the documented newest-first limit.
    return { ok: true, items: parsed.filter((x) => x && typeof x === 'object').slice(0, historyLimit) }
  }

  let historyChain = Promise.resolve()
  function appendHistory(entry) {
    const run = async () => {
      let existing = []
      let warning = null
      try {
        const text = await readFile(historyFile, 'utf8')
        const parsed = JSON.parse(text)
        if (Array.isArray(parsed)) existing = parsed.filter((x) => x && typeof x === 'object')
        else warning = '清理历史格式无效，已重新建立'
      } catch (e) {
        if (!(e && e.code === 'ENOENT')) warning = '清理历史此前无法读取，已重新建立：' + errText(e)
      }
      const items = [entry, ...existing].slice(0, historyLimit)
      await mkdir(dirname(historyFile), { recursive: true })
      const tmp = join(dirname(historyFile), '.cleanup-history-' + process.pid + '-' + Date.now() + '-' + randomUUID() + '.tmp')
      try {
        await writeFile(tmp, JSON.stringify(items, null, 2), { encoding: 'utf8', mode: 0o600 })
        await rename(tmp, historyFile)
      } catch (e) {
        try { await unlink(tmp) } catch (e2) {}
        throw e
      }
      return warning
    }
    const op = historyChain.then(run, run)
    historyChain = op.then(() => {}, () => {})
    return op
  }

  // ---- Open in file manager -------------------------------------------------
  // The request names a row, never a command argument: only a path already
  // present in a live scan or the durable history can be revealed, and the
  // stored form of that path is passed to the OS opener.
  function launchDetached(command, args) {
    return new Promise((ok, fail) => {
      let child
      try { child = spawnImpl(command, args, { detached: true, stdio: 'ignore', windowsHide: false }) } catch (e) { fail(e); return }
      let settled = false
      child.once('error', (e) => { if (!settled) { settled = true; fail(e) } })
      child.once('spawn', () => {
        if (settled) return
        settled = true
        try { child.unref() } catch {}
        ok()
      })
    })
  }

  async function reveal(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('请求体必须是 JSON 对象')
    if (typeof body.path !== 'string' || !body.path.trim() || body.path.length > 4096 || body.path.includes('\0') || !isAbsolute(body.path)) throw invalid('缺少有效的文件路径')
    const wanted = pathKey(resolve(body.path))
    prune()
    let target = null
    for (const entry of scans.values()) {
      for (const group of entry.result.groups || []) {
        for (const row of group.files || []) {
          if (!target && row && typeof row.path === 'string' && pathKey(resolve(row.path)) === wanted) target = row.path
        }
      }
    }
    if (!target) {
      const prior = await history()
      for (const result of prior.items || []) {
        for (const item of result && Array.isArray(result.items) ? result.items : []) {
          if (!target && item && typeof item.path === 'string' && pathKey(resolve(item.path)) === wanted) target = item.path
        }
      }
    }
    if (!target) throw cleanupError('该文件不在当前扫描结果或清理记录中，请重新扫描后再试', 'DSM_CLEANUP_REVEAL_UNKNOWN', 409)
    const folder = dirname(target)
    let folderStat
    try { folderStat = await stat(folder) } catch (e) {
      if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) throw cleanupError('文件所在文件夹已不存在，无法打开', 'DSM_CLEANUP_REVEAL_FOLDER_MISSING', 409)
      throw cleanupError('无法访问文件所在文件夹：' + errText(e), 'DSM_CLEANUP_REVEAL_FAILED', 500)
    }
    if (!folderStat.isDirectory()) throw cleanupError('文件所在文件夹已不存在，无法打开', 'DSM_CLEANUP_REVEAL_FOLDER_MISSING', 409)
    let selectable = false
    try { selectable = (await stat(target)).isFile() } catch {}
    let selected = false
    try {
      if (platform === 'win32') {
        await launchDetached('explorer.exe', selectable ? ['/select,', target] : [folder])
        selected = selectable
      } else if (platform === 'darwin') {
        await launchDetached('open', selectable ? ['-R', target] : [folder])
        selected = selectable
      } else {
        await launchDetached('xdg-open', [folder])
      }
    } catch (e) {
      throw cleanupError('未能打开系统文件管理器：' + errText(e), 'DSM_CLEANUP_REVEAL_FAILED', 500)
    }
    return { ok: true, path: target, folder, selected }
  }

  // ---- Scan ---------------------------------------------------------------
  async function performScan() {
    const started = now()
    const warnings = []
    let complete = true
    let trashOk = true
    let trashStore = { items: [] }
    try { trashStore = normalizeTrashStore(await readTrash()) } catch (e) {
      trashOk = false
      complete = false
      warnings.push('无法读取回收站索引：' + errText(e))
    }
    const trashItems = trashOk ? trashStore.items : []
    const trashSids = new Set()
    const trashMeta = new Map()
    for (const item of trashItems) {
      if (!item || typeof item !== 'object') continue
      const sid = typeof item.sessionId === 'string' ? item.sessionId : ''
      if (!isSafeSessionId(sid) || trashMeta.has(sid)) continue
      trashMeta.set(sid, item)
      trashSids.add(sid)
    }
    let liveOk = true
    let liveIds = new Set()
    try {
      const list = await listLiveSessionIds()
      liveIds = new Set((Array.isArray(list) ? list : []).map(String))
    } catch (e) {
      liveOk = false
      complete = false
      warnings.push('无法读取会话持久化索引：' + errText(e))
    }
    let index
    try { index = await loadRewindIndex(rewindRoot) } catch (e) {
      index = { available: false, ledgers: new Map(), refs: new Map(), warnings: ['无法读取 rewind 目录 ' + rewindRoot + '：' + errText(e)], complete: false }
    }
    warnings.push(...index.warnings)
    if (index.complete === false) complete = false
    if (!trashOk || !liveOk) complete = false
    const ledgerIds = [...index.ledgers.keys()]
    const orphanIds = []
    if (trashOk && liveOk) {
      for (const sid of ledgerIds) {
        if (!isSafeSessionId(sid)) continue
        if (trashSids.has(sid) || liveIds.has(sid)) continue
        orphanIds.push(sid)
      }
    }
    orphanIds.sort()
    const orphanMeta = new Map()
    for (const sid of orphanIds) {
      const meta = await readProjectionMeta(sid, { projcacheDir })
      orphanMeta.set(sid, meta)
      warnings.push(...meta.warnings)
    }
    const trashSpecs = []
    for (const [sid, item] of trashMeta) {
      trashSpecs.push({
        sessionId: sid,
        title: typeof item.title === 'string' && item.title ? item.title : null,
        cwd: typeof item.cwd === 'string' && item.cwd ? item.cwd : null,
      })
    }
    const orphanSpecs = orphanIds.map((sid) => {
      const meta = orphanMeta.get(sid)
      return { sessionId: sid, title: meta.title, cwd: meta.cwd }
    })
    const sessionSpecs = [...trashSpecs, ...orphanSpecs]
    let analysis
    try {
      analysis = await analyzeTrashArtifacts({ sessions: sessionSpecs, rewindRoot, index })
    } catch (e) {
      complete = false
      warnings.push('扫描账本失败：' + errText(e))
      analysis = {
        sessions: sessionSpecs.map((s) => ({ sessionId: s.sessionId, title: s.title, cwd: s.cwd, hasLedger: false, counts: { safe: 0, review: 0, protected: 0, gone: 0 }, files: [] })),
        warnings: [],
      }
    }
    const analyzed = new Map(analysis.sessions.map((s) => [s.sessionId, s]))
    const groups = []
    const groupMap = new Map()
    for (const spec of sessionSpecs) {
      const isTrash = trashMeta.has(spec.sessionId)
      const a = analyzed.get(spec.sessionId)
      const files = a && Array.isArray(a.files) ? a.files : []
      const counts = { safe: 0, review: 0, protected: 0, gone: 0 }
      for (const f of files) if (Object.prototype.hasOwnProperty.call(counts, f.tier)) counts[f.tier]++
      const item = isTrash ? trashMeta.get(spec.sessionId) : null
      const deletedAt = item && Number.isFinite(Number(item.deletedAt)) && Number(item.deletedAt) > 0 ? Number(item.deletedAt) : null
      const group = {
        sessionId: spec.sessionId,
        title: spec.title,
        cwd: spec.cwd,
        status: isTrash ? 'trash' : 'orphan',
        deletedAt,
        ledgerPresent: index.ledgers.has(spec.sessionId),
        counts,
        files,
      }
      groups.push(group)
      groupMap.set(spec.sessionId, group)
    }
    const summary = {
      sessions: groups.length,
      trashSessions: trashSpecs.length,
      orphanSessions: orphanSpecs.length,
      liveLedgers: 0,
      ledgers: index.ledgers.size,
      candidateFiles: 0,
      candidateBytes: 0,
      safeFiles: 0,
      safeBytes: 0,
      reviewFiles: 0,
      reviewBytes: 0,
    }
    for (const sid of ledgerIds) if (!trashSids.has(sid) && liveIds.has(sid)) summary.liveLedgers++
    for (const g of groups) {
      for (const f of g.files) {
        const bytes = f.regularFile && Number.isFinite(f.sizeNow) ? f.sizeNow : 0
        if (f.tier === 'safe') { summary.safeFiles++; summary.safeBytes += bytes }
        if (f.tier === 'review') { summary.reviewFiles++; summary.reviewBytes += bytes }
        if (f.allowed === true) { summary.candidateFiles++; summary.candidateBytes += bytes }
      }
    }
    const durationMs = Math.max(0, now() - started)
    const result = {
      ok: true,
      scanId: randomUUID(),
      generatedAt: new Date(started).toISOString(),
      durationMs,
      available: index.available === true,
      complete,
      summary,
      groups,
      warnings: [...new Set(warnings)],
    }
    return { result, groupMap, trashSids, liveIds }
  }

  async function scan(_body) {
    prune()
    const fresh = await performScan()
    const createdAt = now()
    scans.set(fresh.result.scanId, {
      result: fresh.result,
      groupMap: fresh.groupMap,
      createdAt,
      expiresAt: createdAt + scanTtlMs,
    })
    prune()
    return fresh.result
  }

  // ---- Plan ---------------------------------------------------------------
  async function plan(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('请求体格式无效')
    if (typeof body.scanId !== 'string' || !body.scanId) throw invalid('缺少 scanId')
    const purgeSessionIds = parseSessionIdArray(body.purgeSessionIds, 'purgeSessionIds')
    const removeOrphanLedgerIds = parseSessionIdArray(body.removeOrphanLedgerIds, 'removeOrphanLedgerIds')
    const rawCleanup = body.cleanup === undefined || body.cleanup === null ? [] : body.cleanup
    if (!Array.isArray(rawCleanup)) throw invalid('cleanup 必须是数组')
    if (rawCleanup.length > MAX_CLEANUP_FILES) throw invalid('单次最多清理 ' + MAX_CLEANUP_FILES + ' 个文件')
    const cleanup = []
    const seenCleanup = new Set()
    for (const raw of rawCleanup) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw invalid('cleanup 文件项格式无效')
      const { sessionId, path, sha256 } = raw
      if (!isSafeSessionId(sessionId) || typeof path !== 'string' || !path || path.length > 4096 || path.includes('\0') || !isAbsolute(path)) {
        throw invalid('cleanup 文件路径或会话 ID 无效')
      }
      if (typeof sha256 !== 'string' || !/^[a-fA-F0-9]{64}$/.test(sha256)) throw invalid('cleanup 文件缺少有效的 sha256')
      const key = sessionId + '\0' + pathKey(path)
      if (seenCleanup.has(key)) throw invalid('cleanup 文件清单中有重复项')
      seenCleanup.add(key)
      cleanup.push({ sessionId, path, sha256: sha256.toLowerCase() })
    }
    if (!purgeSessionIds.length && !cleanup.length && !removeOrphanLedgerIds.length) throw invalid('至少需要选择一项清理操作')

    prune()
    const cached = scans.get(body.scanId)
    if (!cached || now() >= cached.expiresAt) {
      scans.delete(body.scanId)
      throw cleanupError('扫描结果已过期或不存在，请重新扫描', 'DSM_CLEANUP_SCAN_EXPIRED', 409)
    }
    const groups = cached.groupMap

    let currentTrash
    try { currentTrash = normalizeTrashStore(await readTrash()) } catch (e) {
      throw stale('回收站状态无法确认，请重新扫描：' + errText(e))
    }
    const currentTrashSids = new Set(currentTrash.items.map((it) => String(it && it.sessionId)))
    let currentLive
    try { const liveNow = await listLiveSessionIds(); currentLive = new Set((Array.isArray(liveNow) ? liveNow : []).map(String)) } catch (e) {
      throw stale('会话状态无法确认，请重新扫描：' + errText(e))
    }

    for (const sid of purgeSessionIds) {
      const g = groups.get(sid)
      if (!g || g.status !== 'trash' || !currentTrashSids.has(sid)) throw stale('会话已不在回收站或状态已变化：' + sid)
    }

    const selectedItems = []
    const checkedOrphanLedgers = new Set()
    for (const item of cleanup) {
      const g = groups.get(item.sessionId)
      if (!g) throw stale('所选文件已不在扫描结果中：' + item.path)
      if (g.status === 'trash') {
        if (!currentTrashSids.has(item.sessionId)) throw stale('回收站状态已变化，请重新扫描')
      } else {
        if (currentTrashSids.has(item.sessionId) || currentLive.has(item.sessionId)) throw stale('无主账本状态已变化，请重新扫描')
        if (!checkedOrphanLedgers.has(item.sessionId)) {
          const dirCheck = await validateLedgerDir(rewindRoot, item.sessionId)
          if (!dirCheck.ok) throw stale('无主账本目录已不存在或状态变化：' + item.sessionId)
          checkedOrphanLedgers.add(item.sessionId)
        }
      }
      const row = g.files.find((f) => pathKey(f.path) === pathKey(item.path))
      if (!row || row.allowed !== true || !row.sha256 || row.sha256.toLowerCase() !== item.sha256) {
        throw stale('所选文件状态或哈希已变化：' + item.path)
      }
      selectedItems.push({ row, status: g.status })
    }

    for (const sid of removeOrphanLedgerIds) {
      const g = groups.get(sid)
      if (!g || g.status !== 'orphan' || g.ledgerPresent !== true) throw stale('无主账本已不在扫描结果中：' + sid)
      if (currentTrashSids.has(sid) || currentLive.has(sid)) throw stale('账本已不属于无主状态：' + sid)
      const dirCheck = await validateLedgerDir(rewindRoot, sid)
      if (!dirCheck.ok) throw stale('无主账本目录已不存在或状态变化：' + sid)
    }

    const createdAt = now()
    const expiresAt = createdAt + planTtlMs
    const planId = randomUUID()
    const reviewItems = selectedItems.filter((it) => it.row.tier === 'review')
    const requiresReview = reviewItems.length > 0
    const counts = {
      purgeSessions: purgeSessionIds.length,
      cleanupFiles: selectedItems.length,
      cleanupBytes: selectedItems.reduce((n, it) => n + (Number.isFinite(it.row.sizeNow) ? it.row.sizeNow : 0), 0),
      safeFiles: selectedItems.filter((it) => it.row.tier === 'safe').length,
      reviewFiles: reviewItems.length,
      removeLedgers: removeOrphanLedgerIds.length,
    }
    const actions = { purgeSessionIds, cleanup, removeOrphanLedgerIds }
    const response = {
      ok: true,
      planId,
      scanId: body.scanId,
      createdAt: new Date(createdAt).toISOString(),
      expiresAt: new Date(expiresAt).toISOString(),
      requiresReview,
      actions,
      items: selectedItems.map((it) => ({ ...it.row })),
      counts,
    }
    plans.set(planId, {
      planId, scanId: body.scanId, createdAt, expiresAt, requiresReview, actions,
      items: selectedItems.map((it) => ({ row: { ...it.row }, status: it.status })),
      counts, state: 'active',
    })
    prune()
    return response
  }

  // ---- Execute ------------------------------------------------------------
  async function execute(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('请求体格式无效')
    if (typeof body.planId !== 'string' || !body.planId) throw invalid('缺少 planId')
    prune()
    const plan = plans.get(body.planId)
    if (!plan) throw cleanupError('清理计划不存在或已过期，请重新生成', 'DSM_CLEANUP_PLAN_EXPIRED', 409)
    if (plan.state === 'executing' || activeExecution) throw cleanupError('已有清理任务正在执行，请稍后再试', 'DSM_CLEANUP_BUSY', 409)
    if (plan.state === 'used') throw cleanupError('清理计划已执行过，请重新生成计划', 'DSM_CLEANUP_PLAN_USED', 409)
    if (now() >= plan.expiresAt) {
      plans.delete(plan.planId)
      throw cleanupError('清理计划已过期，请重新生成', 'DSM_CLEANUP_PLAN_EXPIRED', 409)
    }
    if (plan.requiresReview && body.confirmReview !== true) throw cleanupError('所选文件包含需要复核的项，请确认后再执行', 'DSM_CLEANUP_REVIEW_REQUIRED', 409)

    activeExecution = true
    plan.state = 'executing'
    let consumed = false
    const started = now()
    try {
      // Fresh scan every time; cached scan safety facts are never reused here.
      const fresh = await performScan()
      if (!fresh.result.complete) throw cleanupError('扫描结果不完整，无法安全执行清理，请重新扫描', 'DSM_CLEANUP_INCOMPLETE', 409)
      const fg = fresh.groupMap

      // All-or-nothing preflight BEFORE the first side effect.
      for (const sid of plan.actions.purgeSessionIds) {
        const g = fg.get(sid)
        if (!g || g.status !== 'trash' || !fresh.trashSids.has(sid)) throw stale('会话已不在回收站或状态已变化：' + sid)
      }
      for (const { row: prow, status } of plan.items) {
        const g = fg.get(prow.sessionId)
        if (!g || g.status !== status) throw stale('会话状态已变化，请重新扫描：' + prow.sessionId)
        if (status === 'trash') {
          if (!fresh.trashSids.has(prow.sessionId)) throw stale('回收站成员已变化，请重新扫描：' + prow.sessionId)
        } else if (fresh.trashSids.has(prow.sessionId) || fresh.liveIds.has(prow.sessionId)) {
          throw stale('无主账本状态已变化，请重新扫描：' + prow.sessionId)
        } else if (!g.ledgerPresent) {
          throw stale('无主账本已不存在，请重新扫描：' + prow.sessionId)
        }
        const frow = g.files.find((f) => pathKey(f.path) === pathKey(prow.path))
        if (!frow || frow.allowed !== true || !frow.sha256 || frow.sha256.toLowerCase() !== String(prow.sha256).toLowerCase() || frow.tier !== prow.tier) {
          throw stale('所选文件状态或哈希已变化，请重新扫描：' + prow.path)
        }
      }
      for (const sid of plan.actions.removeOrphanLedgerIds) {
        const g = fg.get(sid)
        if (!g || g.status !== 'orphan' || g.ledgerPresent !== true) throw stale('无主账本已不在扫描结果中：' + sid)
        if (fresh.trashSids.has(sid) || fresh.liveIds.has(sid)) throw stale('账本已不属于无主状态：' + sid)
        const dirCheck = await validateLedgerDir(rewindRoot, sid)
        if (!dirCheck.ok) throw stale('无主账本目录状态已变化：' + sid)
      }

      consumed = true
      const warnings = [...fresh.result.warnings]
      const sessions = []
      const items = []
      const ledgers = []
      const counts = { purgeSessions: 0, cleanedFiles: 0, skippedFiles: 0, failedFiles: 0, freedBytes: 0, removedLedgers: 0, failedLedgers: 0 }
      const purged = new Set()
      let problemCount = 0
      let cascadeProblems = 0
      const titleOf = (sid) => { const g = fg.get(sid); return g ? g.title : null }

      // 1) Purge selected trash sessions through the existing unique purge path.
      for (const sid of plan.actions.purgeSessionIds) {
        if (sessions.some((s) => s.sessionId === sid)) continue
        if (purged.has(sid)) { counts.purgeSessions++; sessions.push({ sessionId: sid, title: titleOf(sid), status: 'purged' }); continue }
        try {
          const out = await purgeSession(sid)
          purged.add(sid)
          counts.purgeSessions++
          sessions.push({ sessionId: sid, title: titleOf(sid), status: 'purged' })
          if (out && Array.isArray(out.cascadedIds)) for (const kid of out.cascadedIds) purged.add(String(kid))
          if (out && Array.isArray(out.cascadeFailures)) {
            for (const f of out.cascadeFailures) {
              cascadeProblems++
              warnings.push('连带彻底删除子会话失败 ' + String(f && f.sessionId) + '：' + String((f && f.error) || 'unknown'))
            }
          }
        } catch (e) {
          problemCount++
          sessions.push({ sessionId: sid, title: titleOf(sid), status: 'failed', error: errText(e) })
        }
      }

      // 2) Clean explicitly selected files, only for purged trash sessions or orphans.
      const groupProblems = new Map()
      const orphanOrder = []
      const noteGroup = (sid, status) => {
        if (status !== 'orphan') return
        if (!orphanOrder.includes(sid)) orphanOrder.push(sid)
      }
      for (const { row: prow, status } of plan.items) {
        const sid = prow.sessionId
        noteGroup(sid, status)
        const g = fg.get(sid)
        const base = { sessionId: sid, path: prow.path, name: prow.name || basename(prow.path) }
        const failGroup = () => { groupProblems.set(sid, (groupProblems.get(sid) || 0) + 1) }
        if (status === 'trash' && !purged.has(sid)) {
          counts.skippedFiles++; problemCount++; failGroup()
          items.push({ ...base, status: 'skipped', reason: 'session-not-purged' })
          continue
        }
        let check
        try { check = await verifyCleanupTarget({ path: base.path, workspace: g ? g.cwd : null, expectedSha256: prow.sha256 }) } catch (e) { check = { ok: false, reason: 'unreadable' } }
        if (!check.ok) {
          counts.skippedFiles++; problemCount++; failGroup()
          items.push({ ...base, status: 'skipped', reason: check.reason || 'unreadable' })
          continue
        }
        try {
          await unlinkFile(base.path)
        } catch (e) {
          if (e && e.code === 'ENOENT') {
            counts.skippedFiles++; problemCount++; failGroup()
            items.push({ ...base, status: 'skipped', reason: 'gone' })
          } else {
            counts.failedFiles++; problemCount++; failGroup()
            items.push({ ...base, status: 'failed', reason: 'unlink-failed', error: errText(e) })
          }
          continue
        }
        counts.cleanedFiles++
        if (Number.isFinite(check.size)) counts.freedBytes += check.size
        items.push({ ...base, status: 'removed' })
      }
      for (const sid of orphanOrder) sessions.push({ sessionId: sid, title: titleOf(sid), status: 'orphan' })

      // 3) Explicit orphan-ledger removal, only after that group's selected
      //    file cleanup succeeded and only for the exact ledger directory.
      for (const sid of plan.actions.removeOrphanLedgerIds) {
        if (!orphanOrder.includes(sid)) orphanOrder.push(sid)
        if (!sessions.some((s) => s.sessionId === sid && s.status === 'orphan')) {
          sessions.push({ sessionId: sid, title: titleOf(sid), status: 'orphan' })
        }
        const problems = groupProblems.get(sid) || 0
        if (problems > 0) {
          problemCount++
          ledgers.push({ sessionId: sid, status: 'skipped', error: '关联文件未全部成功清理，未移除无主账本' })
          warnings.push('无主账本 ' + sid + ' 未移除：所选文件未全部成功清理')
          continue
        }
        let stillOrphan = false
        try {
          const storeNow = normalizeTrashStore(await readTrash())
          const trashNow = new Set(storeNow.items.map((it) => String(it && it.sessionId)))
          const liveList = await listLiveSessionIds()
          const liveNow = new Set((Array.isArray(liveList) ? liveList : []).map(String))
          stillOrphan = !trashNow.has(sid) && !liveNow.has(sid)
        } catch (e) {
          problemCount++
          counts.failedLedgers++
          ledgers.push({ sessionId: sid, status: 'failed', error: '无法复核无主状态：' + errText(e) })
          continue
        }
        if (!stillOrphan) {
          problemCount++
          ledgers.push({ sessionId: sid, status: 'skipped', error: '账本已不属于无主状态，未移除' })
          warnings.push('无主账本 ' + sid + ' 已不属于无主状态，未移除')
          continue
        }
        const dirCheck = await validateLedgerDir(rewindRoot, sid)
        if (!dirCheck.ok) {
          problemCount++
          if (dirCheck.reason === 'gone') {
            ledgers.push({ sessionId: sid, status: 'skipped', error: '无主账本目录已不存在' })
          } else {
            counts.failedLedgers++
            ledgers.push({ sessionId: sid, status: 'failed', error: dirCheck.error || '无主账本目录校验失败' })
          }
          continue
        }
        try {
          await removeLedgerDir(dirCheck.dir)
          counts.removedLedgers++
          ledgers.push({ sessionId: sid, status: 'removed' })
        } catch (e) {
          problemCount++
          counts.failedLedgers++
          ledgers.push({ sessionId: sid, status: 'failed', error: errText(e) })
        }
      }

      const skippedLedgers = ledgers.filter((l) => l.status === 'skipped').length
      const failedSessions = sessions.filter((s) => s.status === 'failed').length
      const totalProblems = problemCount + skippedLedgers + failedSessions + cascadeProblems
      const successCount = counts.purgeSessions + counts.cleanedFiles + counts.removedLedgers
      const status = totalProblems === 0 ? 'completed' : (successCount > 0 ? 'partial' : 'failed')
      const result = {
        id: randomUUID(),
        at: new Date(started).toISOString(),
        durationMs: Math.max(0, now() - started),
        status,
        counts,
        sessions,
        items,
        ledgers,
        warnings: [...new Set(warnings)],
      }

      let historyWarning
      try {
        const warn = await appendHistory(result)
        if (warn) historyWarning = warn
      } catch (e) {
        historyWarning = '清理历史写入失败：' + errText(e)
      }
      const response = { ok: true, result }
      if (historyWarning) response.historyWarning = historyWarning
      plan.state = 'used'
      return response
    } finally {
      activeExecution = false
      if (plan.state === 'executing') plan.state = consumed ? 'used' : 'active'
    }
  }

  return { scan, plan, execute, history, reveal, _internals: { scans, plans, get activeExecution() { return activeExecution } } }
}

// Exported for tests and reuse.
export { verifyCleanupTarget, analyzeTrashArtifacts }
