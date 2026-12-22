// Pure logic for the v4 会话清理中心 client (no React / DOM / Node imports).
// Everything here is deterministic and unit-testable from node --test.

export const CLEANUP_MAX_FILES = 500

export const CLEANUP_ENDPOINTS = {
  scan: '/archived-sessions/cleanup/scan',
  plan: '/archived-sessions/cleanup/plan',
  execute: '/archived-sessions/cleanup/execute',
  history: '/archived-sessions/cleanup/history',
  reveal: '/archived-sessions/cleanup/reveal',
}

export const CLEANUP_VIEWS = [
  { id: 'overview', label: '总览', hint: '可回收空间、安全承诺与最近清理' },
  { id: 'sessions', label: '会话', hint: '搜索、整理、归档、移动、标签与存储' },
  { id: 'trash', label: '回收站', hint: '恢复或彻底删除已删除的会话' },
  { id: 'orphans', label: '无主文件', hint: '按证据逐个确认清理无主文件' },
  { id: 'history', label: '清理记录', hint: '本机保存的清理执行历史' },
]

export const CLEANUP_TIERS = ['safe', 'review', 'protected', 'gone']

export const TIER_META = {
  safe: { label: '未改动', tone: 'safe', hint: '内容与快照账本一致，可以直接清理' },
  review: { label: '有变化', tone: 'review', hint: '内容或快照状态有变化，必须逐个确认后才能清理' },
  protected: { label: '受保护', tone: 'protected', hint: '被共享、位于工作区外或不是普通文件，永远不会被清理' },
  gone: { label: '已不存在', tone: 'gone', hint: '扫描时文件已不存在，无需清理' },
}

export const CLEANUP_NO_WORKSPACE = '__none__'

export function tierMeta(tier) {
  return TIER_META[tier] || { label: '未知', tone: 'gone', hint: '未知的文件分类，不会被选中' }
}

export function reasonText(reason) {
  switch (reason) {
    case 'unchanged': return '内容与快照账本一致，可以直接清理'
    case 'changed': return '当前内容与快照账本记录的基线不一致，需要你确认'
    case 'last-step': return '快照账本没有记录这个文件的基线内容，需要你确认'
    case 'baseline-unavailable': return '账本基线暂时读不出来，无法确认是否改动，需要你确认'
    case 'gone': return '扫描时文件已不存在，无需清理'
    case 'pre-existing': return '文件早于会话存在，不属于本会话创建，受保护'
    case 'invalid-path': return '路径不是绝对路径，受保护'
    case 'unreadable': return '无法读取文件或工作区信息，受保护'
    case 'no-workspace': return '找不到所属工作区，无法确认边界，受保护'
    case 'outside-workspace': return '文件位于工作区之外，受保护'
    case 'shared': return '被多个会话引用，受保护'
    case 'not-regular-file': return '不是普通文件（可能是链接或目录），受保护'
    default: return reason ? ('原因：' + String(reason)) : '未提供原因'
  }
}

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function strOrNull(v) {
  return typeof v === 'string' && v ? v : null
}

export function baseName(p) {
  if (!p || typeof p !== 'string') return ''
  const parts = p.split(/[\\/]+/).filter(Boolean)
  return parts.length ? parts[parts.length - 1] : p
}

export function extOf(nameOrPath) {
  const base = baseName(nameOrPath)
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return ''
  return base.slice(dot + 1).toLowerCase()
}

export function extLabel(ext) {
  return ext ? String(ext).toUpperCase() : '无扩展名'
}

export function fileKey(row) {
  return String(row && row.sessionId != null ? row.sessionId : '') + '\u0000' + String(row && row.path != null ? row.path : '')
}

function normalizeCounts(raw, files) {
  const out = {}
  for (const tier of CLEANUP_TIERS) {
    out[tier] = raw && Number.isFinite(raw[tier]) ? raw[tier] : files.filter((f) => f.tier === tier).length
  }
  return out
}

export function normalizeRow(raw, group) {
  const g = group || {}
  const f = raw && typeof raw === 'object' ? raw : {}
  const tier = CLEANUP_TIERS.includes(f.tier) ? f.tier : 'protected'
  const sessionId = String(f.sessionId != null ? f.sessionId : (g.sessionId != null ? g.sessionId : ''))
  const path = typeof f.path === 'string' ? f.path : ''
  const sha256 = typeof f.sha256 === 'string' && f.sha256 ? f.sha256 : null
  const selectableTier = tier === 'safe' || tier === 'review'
  return {
    sessionId,
    path,
    name: typeof f.name === 'string' && f.name ? f.name : baseName(path),
    tier,
    reason: f.reason ? String(f.reason) : '',
    allowed: f.allowed === true && selectableTier && !!sha256 && !!path && !!sessionId,
    sizeNow: Number.isFinite(f.sizeNow) && f.sizeNow >= 0 ? f.sizeNow : null,
    sha256,
    sharedWith: Array.isArray(f.sharedWith) ? f.sharedWith.map(String) : [],
    mtime: typeof f.mtime === 'string' && f.mtime ? f.mtime : null,
    groupStatus: g.status === 'orphan' ? 'orphan' : 'trash',
    groupTitle: strOrNull(g.title) || strOrNull(f.groupTitle),
    cwd: strOrNull(g.cwd) || strOrNull(f.cwd),
    ledgerPresent: g.ledgerPresent === true || f.ledgerPresent === true,
  }
}

export function normalizeScan(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const groupsIn = Array.isArray(raw.groups) ? raw.groups : []
  const groups = groupsIn.filter((g) => g && typeof g === 'object').map((g) => {
    const files = (Array.isArray(g.files) ? g.files : []).map((f) => normalizeRow(f, g))
    return {
      sessionId: String(g.sessionId != null ? g.sessionId : ''),
      title: strOrNull(g.title),
      cwd: strOrNull(g.cwd),
      status: g.status === 'orphan' ? 'orphan' : 'trash',
      // 后端扫描给的是毫秒时间戳；兼容旧数据里的 ISO 字符串，不能把数字丢掉。
      deletedAt: Number.isFinite(g.deletedAt) && g.deletedAt > 0 ? g.deletedAt : (typeof g.deletedAt === 'string' && g.deletedAt && Number.isFinite(Date.parse(g.deletedAt)) ? g.deletedAt : null),
      ledgerPresent: g.ledgerPresent === true,
      counts: normalizeCounts(g.counts, files),
      files,
    }
  })
  const all = groups.flatMap((g) => g.files)
  const sumBytes = (rows) => rows.reduce((acc, r) => acc + (Number.isFinite(r.sizeNow) ? r.sizeNow : 0), 0)
  const safe = all.filter((r) => r.allowed && r.tier === 'safe')
  const review = all.filter((r) => r.allowed && r.tier === 'review')
  const derived = {
    sessions: groups.length,
    trashSessions: groups.filter((g) => g.status === 'trash').length,
    orphanSessions: groups.filter((g) => g.status === 'orphan').length,
    liveLedgers: groups.filter((g) => g.ledgerPresent).length,
    ledgers: groups.filter((g) => g.ledgerPresent).length,
    candidateFiles: safe.length + review.length,
    candidateBytes: sumBytes(safe) + sumBytes(review),
    safeFiles: safe.length,
    safeBytes: sumBytes(safe),
    reviewFiles: review.length,
    reviewBytes: sumBytes(review),
  }
  const s = raw.summary && typeof raw.summary === 'object' ? raw.summary : {}
  const summary = {}
  for (const key of Object.keys(derived)) summary[key] = Number.isFinite(s[key]) ? s[key] : derived[key]
  return {
    scanId: raw.scanId ? String(raw.scanId) : null,
    generatedAt: strOrNull(raw.generatedAt),
    durationMs: Number.isFinite(raw.durationMs) ? raw.durationMs : null,
    available: raw.available !== false,
    complete: raw.complete === true,
    summary,
    groups,
    warnings: Array.isArray(raw.warnings) ? raw.warnings.map(String) : [],
  }
}

export function scanIsExecutable(scan) {
  return !!(scan && scan.scanId && scan.available !== false && scan.complete === true)
}

export function flattenScanFiles(scan) {
  const groups = scan && Array.isArray(scan.groups) ? scan.groups : []
  return groups.flatMap((g) => (Array.isArray(g.files) ? g.files : []))
}

export function orphanRows(scan) {
  return flattenScanFiles(scan).filter((r) => r.groupStatus === 'orphan')
}

export function isSelectable(row) {
  return !!(row && row.allowed === true && (row.tier === 'safe' || row.tier === 'review') && typeof row.sha256 === 'string' && row.sha256 && row.path && row.sessionId)
}

export function countTiers(rows) {
  const counts = { safe: 0, review: 0, protected: 0, gone: 0, total: 0 }
  for (const r of rows || []) {
    if (r && Object.prototype.hasOwnProperty.call(counts, r.tier)) counts[r.tier]++
    counts.total++
  }
  return counts
}

export function toggleSelection(selected, row, max = CLEANUP_MAX_FILES) {
  const cur = selected && typeof selected === 'object' ? selected : {}
  if (!row || !row.path) return { selected: cur, changed: false, notice: '无法识别这个文件，未改变选择。' }
  const key = fileKey(row)
  if (cur[key]) {
    const next = Object.assign({}, cur)
    delete next[key]
    return { selected: next, changed: true, notice: null }
  }
  if (!isSelectable(row)) {
    const why = row.tier === 'protected' || row.tier === 'gone' ? tierMeta(row.tier).hint : '这个文件缺少校验信息，不能加入清理计划'
    return { selected: cur, changed: false, notice: '不可选择：' + why + '。' }
  }
  if (Object.keys(cur).length >= max) {
    return { selected: cur, changed: false, notice: '一次最多选择 ' + max + ' 个文件，已经到达上限。' }
  }
  const next = Object.assign({}, cur)
  next[key] = true
  return { selected: next, changed: true, notice: null }
}

export function selectSafeIn(selected, rows, max = CLEANUP_MAX_FILES) {
  const cur = Object.assign({}, selected || {})
  let count = Object.keys(cur).length
  let added = 0
  let reviewSkipped = 0
  let protectedSkipped = 0
  let limited = 0
  for (const row of rows || []) {
    if (!isSelectable(row)) { protectedSkipped++; continue }
    if (row.tier !== 'safe') { reviewSkipped++; continue }
    const key = fileKey(row)
    if (cur[key]) continue
    if (count >= max) { limited++; continue }
    cur[key] = true
    count++
    added++
  }
  let notice = null
  if (limited > 0) {
    notice = '一次最多选择 ' + max + ' 个文件，已选满上限；还有 ' + limited + ' 个未改动文件没有选上。'
  } else if (reviewSkipped > 0) {
    notice = added > 0
      ? '已选中 ' + added + ' 个未改动文件；' + reviewSkipped + ' 个有变化或需确认的文件不会自动选中，需要逐个手动勾选。'
      : '当前结果里没有可自动选中的未改动文件；' + reviewSkipped + ' 个有变化或需确认的文件需要逐个手动勾选。'
  } else if (added === 0 && protectedSkipped > 0) {
    notice = '当前结果里没有可选择的未改动文件。'
  }
  return { selected: cur, added, reviewSkipped, protectedSkipped, limited, notice }
}

export function selectedRows(rows, selected) {
  const sel = selected && typeof selected === 'object' ? selected : {}
  return (rows || []).filter((r) => sel[fileKey(r)] === true && isSelectable(r))
}

export function selectionStats(rows, selected) {
  const sel = selected && typeof selected === 'object' ? selected : {}
  const picked = selectedRows(rows, sel)
  const bytes = picked.reduce((acc, r) => acc + (Number.isFinite(r.sizeNow) ? r.sizeNow : 0), 0)
  return {
    count: picked.length,
    bytes,
    safeCount: picked.filter((r) => r.tier === 'safe').length,
    reviewCount: picked.filter((r) => r.tier === 'review').length,
    overLimit: picked.length > CLEANUP_MAX_FILES,
  }
}

export function workspaceLabel(cwd) {
  return cwd ? baseName(cwd) || cwd : '未归属工作区'
}

export function workspaceChoices(rows) {
  const seen = new Set()
  let hasNone = false
  for (const r of rows || []) {
    if (r && r.cwd) seen.add(r.cwd)
    else hasNone = true
  }
  const out = [...seen].sort((a, b) => a.localeCompare(b)).map((cwd) => ({ value: cwd, label: workspaceLabel(cwd) }))
  if (hasNone) out.push({ value: CLEANUP_NO_WORKSPACE, label: '未归属工作区' })
  return out
}

export function extensionChoices(rows) {
  const seen = new Set()
  for (const r of rows || []) seen.add(extOf(r && r.name ? r.name : ''))
  return [...seen].sort().map((ext) => ({ value: ext || CLEANUP_NO_WORKSPACE, label: extLabel(ext) }))
}

export function matchesWorkspace(cwd, workspace) {
  if (!workspace) return true
  if (workspace === CLEANUP_NO_WORKSPACE) return !cwd
  return cwd === workspace
}

export function matchesExtension(name, ext) {
  if (!ext) return true
  const actual = extOf(name || '')
  if (ext === CLEANUP_NO_WORKSPACE) return actual === ''
  return actual === ext
}

export function filterOrphanFiles(rows, filters) {
  const f = filters || {}
  const q = typeof f.query === 'string' ? f.query.trim().toLowerCase() : ''
  const risk = f.risk || ''
  const workspace = f.workspace || ''
  const ext = f.ext || ''
  return (rows || []).filter((r) => {
    if (!r) return false
    if (risk && r.tier !== risk) return false
    if (!matchesWorkspace(r.cwd, workspace)) return false
    if (!matchesExtension(r.name, ext)) return false
    if (q) {
      const hay = [r.path, r.name, r.groupTitle || '', r.sessionId || ''].join('\n').toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
}

export function sortFiles(rows, sort) {
  const arr = (rows || []).slice()
  const bySize = (a, b) => (Number.isFinite(b.sizeNow) ? b.sizeNow : -1) - (Number.isFinite(a.sizeNow) ? a.sizeNow : -1)
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true, sensitivity: 'base' })
  const time = (r) => { const t = r && r.mtime ? Date.parse(r.mtime) : NaN; return Number.isFinite(t) ? t : -Infinity }
  if (sort === 'name-asc') arr.sort((a, b) => byName(a, b) || bySize(a, b) || String(a.path).localeCompare(String(b.path)))
  else if (sort === 'latest-desc') arr.sort((a, b) => time(b) - time(a) || bySize(a, b) || byName(a, b))
  else arr.sort((a, b) => bySize(a, b) || byName(a, b) || String(a.path).localeCompare(String(b.path)))
  return arr
}

export function groupFilesBySession(rows) {
  const order = []
  const map = new Map()
  for (const r of rows || []) {
    if (!r) continue
    const sid = String(r.sessionId != null ? r.sessionId : '')
    let g = map.get(sid)
    if (!g) {
      g = { sessionId: sid, title: r.groupTitle || null, cwd: r.cwd || null, status: r.groupStatus || 'trash', ledgerPresent: r.ledgerPresent === true, files: [], counts: { safe: 0, review: 0, protected: 0, gone: 0 }, bytes: 0 }
      map.set(sid, g)
      order.push(g)
    }
    g.files.push(r)
    if (Object.prototype.hasOwnProperty.call(g.counts, r.tier)) g.counts[r.tier]++
    if (Number.isFinite(r.sizeNow)) g.bytes += r.sizeNow
  }
  return order
}

export function orphanStats(scan) {
  const rows = orphanRows(scan)
  const selectable = rows.filter(isSelectable)
  const sum = (arr) => arr.reduce((acc, r) => acc + (Number.isFinite(r.sizeNow) ? r.sizeNow : 0), 0)
  const safe = selectable.filter((r) => r.tier === 'safe')
  const review = selectable.filter((r) => r.tier === 'review')
  const groups = scan && Array.isArray(scan.groups) ? scan.groups.filter((g) => g.status === 'orphan') : []
  return {
    sessions: groups.length,
    rows,
    files: selectable.length,
    bytes: sum(selectable),
    safeFiles: safe.length,
    safeBytes: sum(safe),
    reviewFiles: review.length,
    reviewBytes: sum(review),
    protectedFiles: rows.filter((r) => r.tier === 'protected').length,
    goneFiles: rows.filter((r) => r.tier === 'gone').length,
    ledgerIds: groups.filter((g) => g.ledgerPresent === true && g.sessionId).map((g) => g.sessionId),
  }
}

export function overviewProjectUsage(scan) {
  const map = new Map()
  for (const row of flattenScanFiles(scan)) {
    if (!isSelectable(row)) continue
    const key = row.cwd || ''
    let item = map.get(key)
    if (!item) {
      item = { key: key || CLEANUP_NO_WORKSPACE, cwd: row.cwd || null, label: workspaceLabel(row.cwd), safeFiles: 0, safeBytes: 0, reviewFiles: 0, reviewBytes: 0, totalBytes: 0 }
      map.set(key, item)
    }
    const size = Number.isFinite(row.sizeNow) ? row.sizeNow : 0
    if (row.tier === 'safe') { item.safeFiles++; item.safeBytes += size }
    else if (row.tier === 'review') { item.reviewFiles++; item.reviewBytes += size }
  }
  return [...map.values()].map((x) => Object.assign(x, { totalBytes: x.safeBytes + x.reviewBytes })).sort((a, b) => b.totalBytes - a.totalBytes || a.label.localeCompare(b.label))
}

export function buildCleanupList(rows) {
  const out = []
  const seen = new Set()
  for (const r of rows || []) {
    if (!isSelectable(r)) continue
    const key = fileKey(r)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ sessionId: r.sessionId, path: r.path, sha256: r.sha256 })
  }
  return out
}

function uniqStrings(arr) {
  return [...new Set((Array.isArray(arr) ? arr : []).filter((x) => typeof x === 'string' && x))]
}

export function buildPlanRequest(input) {
  const i = input || {}
  const body = { scanId: i.scanId ? String(i.scanId) : '' }
  const purge = uniqStrings(i.purgeSessionIds)
  if (purge.length) body.purgeSessionIds = purge
  const cleanup = []
  const seen = new Set()
  for (const c of Array.isArray(i.cleanup) ? i.cleanup : []) {
    if (!c || typeof c.sessionId !== 'string' || !c.sessionId || typeof c.path !== 'string' || !c.path || typeof c.sha256 !== 'string' || !c.sha256) continue
    const key = c.sessionId + '\u0000' + c.path
    if (seen.has(key)) continue
    seen.add(key)
    cleanup.push({ sessionId: c.sessionId, path: c.path, sha256: c.sha256 })
  }
  if (cleanup.length) body.cleanup = cleanup
  const ledgers = uniqStrings(i.removeOrphanLedgerIds)
  if (ledgers.length) body.removeOrphanLedgerIds = ledgers
  return body
}

export function planRequestHasAction(body) {
  if (!body || typeof body !== 'object') return false
  return ['purgeSessionIds', 'cleanup', 'removeOrphanLedgerIds'].some((k) => Array.isArray(body[k]) && body[k].length > 0)
}

export function validatePlanRequest(body) {
  if (!body || !body.scanId) return '缺少扫描编号，请重新扫描后再试。'
  if (!planRequestHasAction(body)) return '还没有选择任何要清理的内容。'
  if (Array.isArray(body.cleanup) && body.cleanup.length > CLEANUP_MAX_FILES) return '一次最多清理 ' + CLEANUP_MAX_FILES + ' 个文件，请减少选择后再生成计划。'
  return null
}

export function buildOrphanPlanRequest(input) {
  const i = input || {}
  return buildPlanRequest({ scanId: i.scanId, cleanup: buildCleanupList(i.rows), removeOrphanLedgerIds: i.ledgerIds })
}

export function normalizePlan(raw) {
  if (!raw || typeof raw !== 'object' || !raw.planId) return null
  const actionsIn = raw.actions && typeof raw.actions === 'object' ? raw.actions : {}
  const items = (Array.isArray(raw.items) ? raw.items : []).filter((x) => x && typeof x === 'object').map((it) => {
    const row = normalizeRow(it, { sessionId: it.sessionId, title: it.title || it.sessionTitle || null, cwd: it.cwd || null, status: it.groupStatus || 'trash' })
    return row
  })
  const cleanupActions = (Array.isArray(actionsIn.cleanup) ? actionsIn.cleanup : []).filter((c) => c && typeof c === 'object' && c.sessionId && c.path).map((c) => ({ sessionId: String(c.sessionId), path: String(c.path), sha256: typeof c.sha256 === 'string' ? c.sha256 : '' }))
  const actions = {
    purgeSessionIds: uniqStrings(actionsIn.purgeSessionIds),
    cleanup: cleanupActions,
    removeOrphanLedgerIds: uniqStrings(actionsIn.removeOrphanLedgerIds),
  }
  const c = raw.counts && typeof raw.counts === 'object' ? raw.counts : {}
  const counts = {
    purgeSessions: Number.isFinite(c.purgeSessions) ? c.purgeSessions : actions.purgeSessionIds.length,
    cleanupFiles: Number.isFinite(c.cleanupFiles) ? c.cleanupFiles : Math.max(items.length, cleanupActions.length),
    cleanupBytes: Number.isFinite(c.cleanupBytes) ? c.cleanupBytes : items.reduce((acc, r) => acc + (Number.isFinite(r.sizeNow) ? r.sizeNow : 0), 0),
    safeFiles: Number.isFinite(c.safeFiles) ? c.safeFiles : items.filter((r) => r.tier === 'safe').length,
    reviewFiles: Number.isFinite(c.reviewFiles) ? c.reviewFiles : items.filter((r) => r.tier === 'review').length,
    removeLedgers: Number.isFinite(c.removeLedgers) ? c.removeLedgers : actions.removeOrphanLedgerIds.length,
  }
  return {
    planId: String(raw.planId),
    scanId: raw.scanId ? String(raw.scanId) : '',
    createdAt: strOrNull(raw.createdAt),
    expiresAt: strOrNull(raw.expiresAt),
    requiresReview: raw.requiresReview === true || items.some((r) => r.tier === 'review'),
    actions,
    items,
    counts,
  }
}

export function canSendExecute(plan, confirmReview) {
  if (!plan || typeof plan !== 'object' || !plan.planId) return false
  return !plan.requiresReview || confirmReview === true
}

export function buildExecuteBody(plan, confirmReview) {
  const body = { planId: plan && plan.planId ? String(plan.planId) : '' }
  if (plan && plan.requiresReview === true && confirmReview === true) body.confirmReview = true
  return body
}

export function normalizeResult(raw) {
  if (!raw || typeof raw !== 'object') return null
  const c = raw.counts && typeof raw.counts === 'object' ? raw.counts : {}
  const counts = {}
  for (const key of ['purgeSessions', 'cleanedFiles', 'skippedFiles', 'failedFiles', 'freedBytes', 'removedLedgers', 'failedLedgers']) counts[key] = num(c[key])
  const status = raw.status === 'completed' || raw.status === 'partial' || raw.status === 'failed' ? raw.status : 'failed'
  return {
    id: strOrNull(raw.id),
    at: strOrNull(raw.at),
    durationMs: Number.isFinite(raw.durationMs) ? raw.durationMs : null,
    status,
    counts,
    sessions: (Array.isArray(raw.sessions) ? raw.sessions : []).filter((s) => s && typeof s === 'object').map((s) => ({
      sessionId: String(s.sessionId != null ? s.sessionId : ''),
      title: strOrNull(s.title),
      status: s.status === 'purged' || s.status === 'failed' || s.status === 'orphan' ? s.status : 'failed',
      error: strOrNull(s.error),
    })),
    items: (Array.isArray(raw.items) ? raw.items : []).filter((i) => i && typeof i === 'object').map((i) => ({
      sessionId: String(i.sessionId != null ? i.sessionId : ''),
      path: typeof i.path === 'string' ? i.path : '',
      name: typeof i.name === 'string' && i.name ? i.name : baseName(i.path),
      status: i.status === 'removed' || i.status === 'skipped' || i.status === 'failed' ? i.status : 'failed',
      reason: strOrNull(i.reason),
      error: strOrNull(i.error),
    })),
    ledgers: (Array.isArray(raw.ledgers) ? raw.ledgers : []).filter((l) => l && typeof l === 'object').map((l) => ({
      sessionId: String(l.sessionId != null ? l.sessionId : ''),
      status: l.status === 'removed' || l.status === 'skipped' || l.status === 'failed' ? l.status : 'failed',
      error: strOrNull(l.error),
    })),
    warnings: Array.isArray(raw.warnings) ? raw.warnings.map(String) : [],
  }
}

export function normalizeHistoryResponse(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, items: [], warning: '服务端返回的清理记录格式无法识别。', invalid: true }
  const list = Array.isArray(raw.items) ? raw.items : []
  const items = list.map(normalizeResult).filter(Boolean)
  let warning = strOrNull(raw.warning)
  if (items.length !== list.length) warning = (warning ? warning + ' ' : '') + '有 ' + (list.length - items.length) + ' 条清理记录无法识别，已忽略。'
  return { ok: raw.ok !== false, items, warning, invalid: false }
}

export const CLEANUP_ERROR_TEXT = {
  DSM_CLEANUP_SCAN_EXPIRED: '扫描结果已过期，需要重新扫描后再生成计划。没有删除任何内容。',
  DSM_CLEANUP_PLAN_EXPIRED: '这份清理计划已过期（计划约 10 分钟内有效）。没有删除任何内容，请重新生成计划。',
  DSM_CLEANUP_PLAN_USED: '这份清理计划已经执行过，不能重复使用。没有删除任何内容，请重新扫描确认当前状态。',
  DSM_CLEANUP_BUSY: '另一个清理任务正在执行，本次没有做任何改动。请等它结束后再试。',
  DSM_CLEANUP_REVIEW_REQUIRED: '计划中包含需要确认的文件，请先勾选确认再执行。没有删除任何内容。',
  DSM_CLEANUP_INCOMPLETE: '扫描结果不完整，服务端拒绝执行清理。没有删除任何内容，请重新扫描。',
  DSM_CLEANUP_PLAN_STALE: '计划生成后文件或会话状态又发生了变化，服务端已拒绝执行，没有删除任何内容。请重新扫描后生成新计划。',
  DSM_CLEANUP_INVALID: '清理请求没有通过校验。没有删除任何内容，请重新扫描并重新选择。',
  DSM_CLEANUP_NOT_FOUND: '没有找到清理接口，当前后端版本可能还不支持清理中心。',
  DSM_CLEANUP_REVEAL_UNKNOWN: '无法打开文件夹：当前扫描结果已过期，或这个文件不在扫描结果和清理记录中。请重新扫描后再试。',
  DSM_CLEANUP_REVEAL_FOLDER_MISSING: '无法打开文件夹：这个文件所在的文件夹已经不存在。请重新扫描确认当前状态。',
  DSM_CLEANUP_REVEAL_FAILED: '未能调起系统文件管理器。请确认 DSH 运行在桌面会话中，或手动打开这个文件的路径。',
  NETWORK: '无法连接到 DSH 服务，请检查服务是否仍在运行后重试。',
  BAD_RESPONSE: '服务端返回了无法识别的内容，请稍后重试。',
}

export function cleanupErrorCode(e) {
  if (!e) return ''
  if (typeof e === 'string') return e
  if (e.code) return String(e.code)
  if (typeof e.message === 'string' && /^DSM_CLEANUP_[A-Z_]+$/.test(e.message.trim())) return e.message.trim()
  return ''
}

export function describeCleanupError(e) {
  if (!e) return '操作失败：未知错误。'
  const code = cleanupErrorCode(e)
  if (code && CLEANUP_ERROR_TEXT[code]) return CLEANUP_ERROR_TEXT[code]
  const status = typeof e === 'object' ? e.status : null
  if (status === 404) return CLEANUP_ERROR_TEXT.DSM_CLEANUP_NOT_FOUND
  if (status >= 500 || /^HTTP_5\d\d$/.test(code)) return 'DSH 服务暂时出错，本次操作可能没有完成。请刷新状态并查看清理记录确认结果后，再决定是否重试。'
  if (code === 'HTTP_404') return CLEANUP_ERROR_TEXT.DSM_CLEANUP_NOT_FOUND
  const msg = typeof e === 'object' && e.message ? String(e.message).trim() : (typeof e === 'string' ? e.trim() : '')
  if (code && /^DSM_CLEANUP_/.test(code)) return msg ? ('清理服务拒绝了本次操作：' + msg + '。没有删除任何内容。') : '清理服务拒绝了本次操作，请重新扫描后再试。'
  return msg ? ('操作失败：' + msg) : '操作失败：未知错误，请重试。'
}

export function isStaleCleanupError(codeOrErr) {
  const code = cleanupErrorCode(codeOrErr)
  return ['DSM_CLEANUP_SCAN_EXPIRED', 'DSM_CLEANUP_PLAN_STALE', 'DSM_CLEANUP_PLAN_EXPIRED', 'DSM_CLEANUP_PLAN_USED', 'DSM_CLEANUP_INCOMPLETE'].includes(code)
}

export function isBusyCleanupError(codeOrErr) {
  return cleanupErrorCode(codeOrErr) === 'DSM_CLEANUP_BUSY'
}

export function isUncertainCleanupError(codeOrErr) {
  const code = cleanupErrorCode(codeOrErr)
  return code === 'NETWORK' || code === 'BAD_RESPONSE' || /^HTTP_5\d\d$/.test(code)
}

export function createCleanupApi(fetchImpl) {
  const f = fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null)
  async function request(method, path, body) {
    if (!f) { const e = new Error('当前环境没有可用的 fetch'); e.code = 'NETWORK'; throw e }
    let res
    try {
      res = method === 'GET'
        ? await f(path, { method: 'GET', headers: { Accept: 'application/json' } })
        : await f(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body || {}) })
    } catch (cause) {
      const e = new Error(cause && cause.message ? cause.message : '网络请求失败')
      e.code = 'NETWORK'
      e.cause = cause
      throw e
    }
    let data = null
    try { data = await res.json() } catch (cause) { data = null }
    if (!res.ok) {
      const errField = data && typeof data.error === 'string' ? data.error : ''
      const e = new Error((data && (data.message || errField)) || ('HTTP ' + res.status))
      e.code = (data && data.code) || (/^DSM_[A-Z_]+$/.test(errField) ? errField : '') || ('HTTP_' + res.status)
      e.status = res.status
      throw e
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) { const e = new Error('服务端返回了无法识别的内容'); e.code = 'BAD_RESPONSE'; e.status = res.status; throw e }
    return data
  }
  return {
    // 冻结契约：扫描请求体只有 {}；服务端每次都现场扫描，是否由「重新扫描」触发只影响界面上的忙碌态。
    scan: () => request('POST', CLEANUP_ENDPOINTS.scan, {}),
    plan: (body) => request('POST', CLEANUP_ENDPOINTS.plan, body || {}),
    execute: (body) => request('POST', CLEANUP_ENDPOINTS.execute, body || {}),
    history: () => request('GET', CLEANUP_ENDPOINTS.history),
    reveal: (path) => request('POST', CLEANUP_ENDPOINTS.reveal, { path }),
  }
}

export function formatBytes(n) {
  const v = Number(n)
  if (!Number.isFinite(v) || v < 0) return '—'
  if (v < 1024) return Math.round(v) + ' B'
  const units = ['KB', 'MB', 'GB', 'TB']
  let x = v / 1024
  let i = 0
  while (x >= 1024 && i < units.length - 1) { x /= 1024; i++ }
  return (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)) + ' ' + units[i]
}

function pad2(n) { return String(n).padStart(2, '0') }

export function formatDateTime(iso) {
  if (!iso) return '时间未知'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '时间未知'
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds())
}

export function formatDuration(ms) {
  const v = Number(ms)
  if (!Number.isFinite(v) || v < 0) return '—'
  if (v < 1000) return Math.round(v) + ' ms'
  if (v < 60000) return (v / 1000).toFixed(1) + ' s'
  return Math.floor(v / 60000) + ' 分 ' + Math.round((v % 60000) / 1000) + ' 秒'
}

export function statusLabel(status) {
  switch (status) {
    case 'completed': return '已完成'
    case 'partial': return '部分完成'
    case 'failed': return '失败'
    case 'removed': return '已移除'
    case 'skipped': return '已跳过'
    case 'purged': return '已删除'
    // 无主会话只清理了所选文件，会话本身并未被删除；这是正常的结果标记，不是异常。
    case 'orphan': return '无主会话（仅清理文件）'
    default: return status ? String(status) : '未知'
  }
}

export function resultHasTrouble(result) {
  if (!result) return true
  const c = result.counts || {}
  if (result.status !== 'completed') return true
  if (num(c.skippedFiles) > 0 || num(c.failedFiles) > 0 || num(c.failedLedgers) > 0) return true
  // 后端对「无主会话只清理所选文件」会写入 status: 'orphan' 的正常标记；
  // 这种完成结果没有删会话，也没有任何失败，不能标成异常或红色提示。
  if ((result.sessions || []).some((s) => s && s.status !== 'purged' && s.status !== 'orphan')) return true
  if ((result.items || []).some((i) => i.status !== 'removed')) return true
  if ((result.ledgers || []).some((l) => l.status !== 'removed')) return true
  if ((result.warnings || []).length > 0) return true
  return false
}

export function resultHeadline(result) {
  if (!result) return '没有清理结果'
  if (result.status === 'completed') return resultHasTrouble(result) ? '清理已执行，但有需要注意的项' : '清理完成'
  if (result.status === 'partial') return '清理部分完成'
  return '清理失败'
}

export function resultSummaryText(result) {
  if (!result) return '没有结果'
  const c = result.counts || {}
  const parts = ['删除 ' + num(c.purgeSessions) + ' 个会话', '清理 ' + num(c.cleanedFiles) + ' 个文件', '释放 ' + formatBytes(num(c.freedBytes))]
  if (num(c.skippedFiles)) parts.push('跳过 ' + num(c.skippedFiles) + ' 个文件')
  if (num(c.failedFiles)) parts.push(num(c.failedFiles) + ' 个文件失败')
  if (num(c.removedLedgers)) parts.push('移除 ' + num(c.removedLedgers) + ' 个账本')
  if (num(c.failedLedgers)) parts.push(num(c.failedLedgers) + ' 个账本移除失败')
  // 只清理无主残留文件时没有删除任何会话；明确说明，避免把正常完成理解成删了会话。
  if (num(c.purgeSessions) === 0 && (result.sessions || []).some((s) => s && s.status === 'orphan')) parts.push('无主会话仅清理文件，未删除会话')
  return parts.join(' · ')
}

export function historySummaryText(item) {
  return resultSummaryText(item)
}

export function historyToJSON(items, now = new Date()) {
  const list = Array.isArray(items) ? items : []
  return JSON.stringify({ exportedAt: new Date(now).toISOString(), count: list.length, items: list }, null, 2)
}

export function historyExportFilename(now = new Date()) {
  const d = new Date(now)
  const stamp = d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds())
  return 'dsh-cleanup-history-' + stamp + '.json'
}

export function headerStatus(scan, busy, error) {
  if (busy && !scan) return '正在读取扫描结果…'
  if (error && !scan) return '扫描未完成，可重新扫描后再查看可回收空间'
  if (!scan) return '尚未扫描'
  if (error) return '最近一次重新扫描没有成功，下面显示的是上一次的结果'
  const s = scan.summary || {}
  if (!scan.complete) return '扫描不完整：为避免误删，执行清理前需要重新扫描成功'
  if (num(s.candidateFiles) > 0) return '发现 ' + num(s.candidateFiles) + ' 个可清理候选，约 ' + formatBytes(num(s.candidateBytes)) + '；每一步都会先向你确认'
  return '暂未发现可清理的候选文件'
}
