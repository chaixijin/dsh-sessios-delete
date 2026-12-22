// Read-only evidence for "files created by a session".
//
// DSH's rewind-snapshots ledger is the only durable record we found that says
// which files a conversation touched. Each checkpoint stores the state BEFORE
// a message: blob:null means "the path did not exist then", otherwise the blob
// is the content at that moment. We use that to find files that were created
// during the conversation and are still on disk.
//
// This module NEVER deletes or writes anything. It only classifies paths and
// returns the evidence the host route needs to validate an explicit cleanup.
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, readdir, readFile, realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path'

export const MAX_CLEANUP_FILES = 500

// Explicit override for tests / non-standard layouts. DSH_HOME is honoured
// when present; otherwise the same ~/.dsh convention as the rest of the plugin.
export function defaultRewindDir(env = process.env) {
  if (env.DSH_SESSIONS_MANAGER_REWIND_DIR) return resolve(env.DSH_SESSIONS_MANAGER_REWIND_DIR)
  return join(resolve(env.DSH_HOME || join(homedir(), '.dsh')), 'rewind-snapshots')
}

function normalizeKey(p) {
  const s = String(p)
  return process.platform === 'win32' ? s.toLowerCase() : s
}

function isoTime(v) {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? new Date(n).toISOString() : null
}

// A cleanup candidate must be inside the workspace the session was bound to.
// This is deliberately lexical: we only ever unlink a regular file (lstat),
// never recurse into a directory or follow a symlink.
export function isInsideWorkspace(file, workspace) {
  if (typeof file !== 'string' || typeof workspace !== 'string') return false
  if (!isAbsolute(file) || !isAbsolute(workspace)) return false
  const rel = relative(resolve(workspace), resolve(file))
  return !!rel && rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel)
}

async function sha256File(file) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

function errText(e) {
  return String((e && (e.code || e.message)) || e)
}

async function readLedgerDir(dir) {
  const warnings = []
  let complete = true
  let entries
  try {
    entries = await readdir(join(dir, 'checkpoints'), { withFileTypes: true })
  } catch (e) {
    if (e && e.code !== 'ENOENT' && e.code !== 'ENOTDIR') {
      warnings.push('无法读取快照目录 ' + dir + '：' + errText(e))
      complete = false
    }
    return { checkpoints: [], warnings, complete }
  }
  const checkpoints = []
  for (const ent of entries) {
    if (!ent.isFile() || !ent.name.endsWith('.json')) continue
    const file = join(dir, 'checkpoints', ent.name)
    try {
      const raw = JSON.parse(await readFile(file, 'utf8'))
      if (!raw || typeof raw !== 'object' || !raw.files || typeof raw.files !== 'object' || Array.isArray(raw.files)) {
        warnings.push('忽略格式不符的 checkpoint：' + file)
        complete = false
        continue
      }
      checkpoints.push({ time: Number(raw.time) || 0, messageId: raw.messageId ?? null, files: raw.files })
    } catch (e) {
      warnings.push('快照解析失败 ' + file + '：' + errText(e))
      complete = false
    }
  }
  checkpoints.sort((a, b) => a.time - b.time)
  return { checkpoints, warnings, complete }
}

// Read every ledger under rewindRoot once. The reference map is what lets us
// refuse files that another conversation's ledger also knows about.
export async function loadRewindIndex(rewindRoot) {
  const ledgers = new Map()
  const refs = new Map()
  const warnings = []
  let complete = true
  let entries
  try {
    entries = await readdir(rewindRoot, { withFileTypes: true })
  } catch (e) {
    if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) return { available: false, ledgers, refs, warnings, complete: true }
    return { available: false, ledgers, refs, warnings: ['无法读取 rewind 目录 ' + rewindRoot + '：' + errText(e)], complete: false }
  }
  for (const ent of entries) {
    if (!ent.isDirectory()) continue // symlinks and files are not ledgers
    const dir = join(rewindRoot, ent.name)
    const ledger = await readLedgerDir(dir)
    ledger.dir = dir
    ledgers.set(ent.name, ledger)
    warnings.push(...ledger.warnings)
    if (ledger.complete === false) complete = false
    for (const cp of ledger.checkpoints) {
      for (const p of Object.keys(cp.files)) {
        if (typeof p !== 'string' || !p) continue
        const key = normalizeKey(p)
        if (!refs.has(key)) refs.set(key, new Set())
        refs.get(key).add(ent.name)
      }
    }
  }
  return { available: true, ledgers, refs, warnings, complete }
}

const TIER_ORDER = { safe: 0, review: 1, protected: 2, gone: 3 }

async function classifyLedger(session, ledger, refs) {
  const sid = String(session.sessionId)
  const workspace = typeof session.cwd === 'string' && session.cwd ? session.cwd : null
  let realWorkspace = null
  if (workspace) { try { realWorkspace = await realpath(workspace) } catch { /* classified as unreadable if a candidate exists */ } }
  const first = new Map()
  const last = new Map()
  for (const cp of ledger.checkpoints) {
    for (const [rawPath, entry] of Object.entries(cp.files)) {
      if (typeof rawPath !== 'string' || !rawPath || !entry || typeof entry !== 'object') continue
      const key = normalizeKey(rawPath)
      if (!first.has(key)) first.set(key, { path: rawPath, entry, time: cp.time })
      last.set(key, { path: rawPath, entry, time: cp.time })
    }
  }

  const blobHashCache = new Map()
  async function hashBlob(blob) {
    if (typeof blob !== 'string' || !blob || blob === '.' || blob === '..' || basename(blob) !== blob) return { ok: false }
    const file = join(ledger.dir, 'versions', blob)
    if (blobHashCache.has(file)) return blobHashCache.get(file)
    let out
    try { out = { ok: true, hash: await sha256File(file) } }
    catch (e) { out = { ok: false } }
    blobHashCache.set(file, out)
    return out
  }

  const files = []
  for (const [key, lastRec] of last) {
    const path = lastRec.path
    const le = lastRec.entry
    const fe = first.get(key).entry
    const created = fe.blob === null
    const sharedWith = [...(refs.get(key) || [])].filter((x) => x !== sid).sort()
    let st = null
    let statError = null
    // Never lstat a relative value: it would resolve against DSH's cwd.
    if (isAbsolute(path)) {
      try { st = await lstat(path) } catch (e) { if (!e || (e.code !== 'ENOENT' && e.code !== 'ENOTDIR')) statError = e }
    }
    const existsNow = !!st
    let tier = 'protected'
    let reason = 'pre-existing'
    let sha256 = null
    const regularFile = !!st && st.isFile()

    if (!isAbsolute(path)) { tier = 'protected'; reason = 'invalid-path' }
    else if (statError) { tier = 'protected'; reason = 'unreadable' }
    else if (!st) { tier = 'gone'; reason = 'gone' }
    else if (!created) { tier = 'protected'; reason = 'pre-existing' }
    else if (!workspace) { tier = 'protected'; reason = 'no-workspace' }
    else if (!isInsideWorkspace(path, workspace)) { tier = 'protected'; reason = 'outside-workspace' }
    else if (sharedWith.length) { tier = 'protected'; reason = 'shared' }
    else if (!regularFile) { tier = 'protected'; reason = 'not-regular-file' }
    else {
      // Lexical containment is not enough: a parent directory can be a junction or
      // symlink that resolves outside the workspace. Unlink would act on the path
      // through it, so check the real target as well before offering the file.
      let canonical = null
      try { canonical = realWorkspace ? await realpath(path) : null }
      catch { canonical = null }
      if (!realWorkspace || !canonical) {
        tier = 'protected'; reason = 'unreadable'
      } else if (!isInsideWorkspace(canonical, realWorkspace)) {
        tier = 'protected'; reason = 'outside-workspace'
      } else {
        try { sha256 = await sha256File(path) }
        catch (e) { tier = 'protected'; reason = 'unreadable' }
      }
      if (sha256) {
        if (le.blob === null) { tier = 'review'; reason = 'last-step' }
        else {
          const h = await hashBlob(le.blob)
          if (!h.ok) { tier = 'review'; reason = 'baseline-unavailable' }
          else if (h.hash === sha256) { tier = 'safe'; reason = 'unchanged' }
          else { tier = 'review'; reason = 'changed' }
        }
      }
    }

    files.push({
      sessionId: sid,
      path,
      name: basename(path),
      tier,
      reason,
      allowed: tier === 'safe' || tier === 'review',
      created,
      inWorkspace: !!workspace && isInsideWorkspace(path, workspace),
      existsNow,
      regularFile,
      sizeNow: st && regularFile ? st.size : null,
      mtime: st && regularFile ? st.mtime.toISOString() : null,
      sha256,
      sharedWith,
      firstSeenAt: isoTime(first.get(key).time),
      lastSnapshotAt: isoTime(lastRec.time),
    })
  }
  files.sort((a, b) => (TIER_ORDER[a.tier] - TIER_ORDER[b.tier]) || (normalizeKey(a.path) < normalizeKey(b.path) ? -1 : normalizeKey(a.path) > normalizeKey(b.path) ? 1 : 0))
  const counts = { safe: 0, review: 0, protected: 0, gone: 0 }
  for (const f of files) counts[f.tier]++
  return { files, counts }
}

// sessions: [{ sessionId, title?, cwd? }]. Returns rows grouped per session.
// Missing ledgers are reported as hasLedger:false rather than as an error.
export async function analyzeTrashArtifacts({ sessions, rewindRoot = defaultRewindDir(), index: preloadedIndex = null }) {
  const index = preloadedIndex || await loadRewindIndex(rewindRoot)
  const warnings = [...index.warnings]
  const totals = { safe: 0, review: 0, protected: 0, gone: 0 }
  const outSessions = []
  const seen = new Set()
  for (const s of Array.isArray(sessions) ? sessions : []) {
    const sid = s && typeof s.sessionId === 'string' ? s.sessionId : ''
    if (!sid || seen.has(sid)) continue
    seen.add(sid)
    const ledger = index.ledgers.get(sid)
    if (!ledger || !ledger.checkpoints.length) {
      outSessions.push({ sessionId: sid, title: s.title || null, cwd: s.cwd || null, hasLedger: false, counts: { safe: 0, review: 0, protected: 0, gone: 0 }, files: [] })
      continue
    }
    const { files, counts } = await classifyLedger(s, ledger, index.refs)
    for (const k of Object.keys(totals)) totals[k] += counts[k]
    outSessions.push({ sessionId: sid, title: s.title || null, cwd: s.cwd || null, hasLedger: true, counts, files })
  }
  return { ok: true, generatedAt: new Date().toISOString(), rewindRoot, available: index.available, complete: index.complete !== false, sessions: outSessions, totals, warnings }
}

// Immediate pre-unlink check. The ledger analysis is only evidence; right
// before unlinking we re-lstat (never follow a final symlink), confirm the real
// target is still inside the real workspace, re-hash the bytes and re-stat so
// a replacement during hashing is also rejected. Callers must treat every
// non-ok result as "skip this path", never as permission to unlink.
export async function verifyCleanupTarget({ path, workspace, expectedSha256 }) {
  if (typeof path !== 'string' || !isAbsolute(path) || typeof workspace !== 'string' || !workspace) return { ok: false, reason: 'invalid-path' }
  if (!isInsideWorkspace(path, workspace)) return { ok: false, reason: 'outside-workspace' }
  let realWorkspace
  try { realWorkspace = await realpath(workspace) } catch { return { ok: false, reason: 'unreadable' } }
  let st
  try { st = await lstat(path) } catch (e) {
    if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) return { ok: false, reason: 'gone' }
    return { ok: false, reason: 'unreadable' }
  }
  if (!st.isFile()) return { ok: false, reason: 'not-regular-file' }
  let canonical
  try { canonical = await realpath(path) } catch { return { ok: false, reason: 'unreadable' } }
  if (!isInsideWorkspace(canonical, realWorkspace)) return { ok: false, reason: 'outside-workspace' }
  let actual
  try { actual = await sha256File(path) } catch { return { ok: false, reason: 'unreadable' } }
  if (typeof expectedSha256 !== 'string' || actual.toLowerCase() !== expectedSha256.toLowerCase()) return { ok: false, reason: 'changed', sha256: actual }
  let st2
  try { st2 = await lstat(path) } catch { return { ok: false, reason: 'gone' } }
  if (!st2.isFile() || st2.size !== st.size || st2.mtimeMs !== st.mtimeMs || (st.ino && st2.ino && st.ino !== st2.ino)) return { ok: false, reason: 'changed' }
  return { ok: true, size: st.size, sha256: actual }
}
