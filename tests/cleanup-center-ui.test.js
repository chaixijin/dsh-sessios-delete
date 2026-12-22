// v4 会话清理中心：纯逻辑、静态界面契约、JSX 编译与真实 DOM 挂载交互测试。
// 挂载用例用 jsdom + React 19 驱动计划确认对话框，验证父级重扫时的状态与焦点。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { buildSync } from 'esbuild'
import * as C from '../src/client/cleanup-center-logic.js'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const read = (p) => readFileSync(join(root, p), 'utf8')
const ui = read('src/client/cleanup-center.jsx')
const parent = read('src/client/index.jsx')
const logicSrc = read('src/client/cleanup-center-logic.js')

function mkRow(sid, name, tier, opts = {}) {
  const allowed = opts.allowed !== undefined ? opts.allowed : (tier === 'safe' || tier === 'review')
  const ws = { 'trash-1': 'alpha', 'orphan-1': 'alpha', 'orphan-3': 'beta' }[sid] || 'outside'
  return {
    sessionId: sid,
    name,
    path: opts.path || ('D:/work/' + ws + '/' + name),
    tier,
    allowed,
    sha256: opts.sha256 !== undefined ? opts.sha256 : (allowed ? 'sha-' + sid + '-' + name : null),
    sizeNow: opts.size !== undefined ? opts.size : 10,
    reason: opts.reason || tier,
    mtime: opts.mtime !== undefined ? opts.mtime : null,
  }
}

function makeRaw(overrides = {}) {
  return {
    ok: true,
    scanId: 'scan-1',
    generatedAt: '2026-12-21T04:00:00.000Z',
    durationMs: 1234,
    available: true,
    complete: true,
    warnings: [],
    groups: [
      {
        sessionId: 'trash-1', title: '回收站甲', cwd: 'D:/work/alpha', status: 'trash', deletedAt: 1797638400000, ledgerPresent: true,
        files: [
          mkRow('trash-1', 'a.txt', 'safe', { size: 100, sha256: 'h-t1', mtime: '2026-12-01T10:00:00.000Z', reason: 'unchanged' }),
          mkRow('trash-1', 'b.log', 'review', { size: 300, sha256: 'h-t2', mtime: '2026-12-03T10:00:00.000Z', reason: 'changed' }),
          mkRow('trash-1', 'c.bin', 'protected', { allowed: false, size: 50, sha256: null, reason: 'shared' }),
          mkRow('trash-1', 'd.txt', 'gone', { allowed: false, size: 30, sha256: null, reason: 'gone' }),
        ],
      },
      {
        sessionId: 'orphan-1', title: '无主甲', cwd: 'D:/work/alpha', status: 'orphan', ledgerPresent: true,
        files: [
          mkRow('orphan-1', 'report.md', 'safe', { size: 200, sha256: 'h-o1', mtime: '2026-12-05T10:00:00.000Z', reason: 'unchanged' }),
          mkRow('orphan-1', 'app.log', 'review', { size: 500, sha256: 'h-o2', mtime: '2026-12-10T10:00:00.000Z', reason: 'changed' }),
          mkRow('orphan-1', 'shared.bin', 'protected', { allowed: false, size: 9999, sha256: null, reason: 'shared' }),
          mkRow('orphan-1', 'gone.txt', 'gone', { allowed: false, size: 30, sha256: null, mtime: '2026-11-01T10:00:00.000Z', reason: 'gone' }),
        ],
      },
      {
        sessionId: 'orphan-2', title: '无主乙', cwd: null, status: 'orphan', ledgerPresent: false,
        files: [
          mkRow('orphan-2', 'Makefile', 'protected', { allowed: false, path: 'D:/outside/Makefile', size: 4096, sha256: null, mtime: '2026-12-02T10:00:00.000Z', reason: 'no-workspace' }),
        ],
      },
      {
        sessionId: 'orphan-3', title: '无主丙', cwd: 'D:/work/beta', status: 'orphan', ledgerPresent: true,
        files: [
          mkRow('orphan-3', 'data.JSON', 'safe', { size: 1000, sha256: 'h-p1', mtime: '2026-12-08T10:00:00.000Z', reason: 'unchanged' }),
          mkRow('orphan-3', 'LICENSE', 'safe', { size: 2000, sha256: 'h-p2', mtime: null, reason: 'unchanged' }),
          mkRow('orphan-3', 'app.log', 'review', { size: 700, sha256: 'h-p3', mtime: '2026-12-09T10:00:00.000Z', reason: 'changed' }),
        ],
      },
    ],
    ...overrides,
  }
}

const scan = C.normalizeScan(makeRaw())
const rows = C.orphanRows(scan)
const ids = (list) => list.map((r) => r.sessionId + '/' + r.name)
const byId = (list, sid, name) => list.find((r) => r.sessionId === sid && r.name === name)
const report = byId(rows, 'orphan-1', 'report.md')
const o1app = byId(rows, 'orphan-1', 'app.log')
const shared = byId(rows, 'orphan-1', 'shared.bin')
const gone = byId(rows, 'orphan-1', 'gone.txt')
const makefile = byId(rows, 'orphan-2', 'Makefile')
const dataJson = byId(rows, 'orphan-3', 'data.JSON')
const license = byId(rows, 'orphan-3', 'LICENSE')
const o3app = byId(rows, 'orphan-3', 'app.log')

const RAW_RESULT = {
  ok: true, id: 'run-1', at: '2026-12-21T04:05:00.000Z', durationMs: 850, status: 'completed',
  counts: { purgeSessions: 1, cleanedFiles: 1, skippedFiles: 0, failedFiles: 0, freedBytes: 300, removedLedgers: 1, failedLedgers: 0 },
  sessions: [{ sessionId: 'trash-1', title: '回收站甲', status: 'purged' }],
  items: [{ sessionId: 'orphan-1', path: 'D:/work/alpha/report.md', name: 'report.md', status: 'removed' }],
  ledgers: [{ sessionId: 'orphan-1', status: 'removed' }],
  warnings: [],
}

// ---------------------------------------------------------------- 扫描与总览

test('常量：导航五项、500 文件上限、五个接口路径（无 /api 前缀）', () => {
  assert.deepEqual(C.CLEANUP_VIEWS.map((v) => v.id), ['overview', 'sessions', 'trash', 'orphans', 'history'])
  assert.deepEqual(C.CLEANUP_VIEWS.map((v) => v.label), ['总览', '会话', '回收站', '无主文件', '清理记录'])
  assert.equal(C.CLEANUP_MAX_FILES, 500)
  assert.deepEqual(C.CLEANUP_ENDPOINTS, {
    scan: '/archived-sessions/cleanup/scan',
    plan: '/archived-sessions/cleanup/plan',
    execute: '/archived-sessions/cleanup/execute',
    history: '/archived-sessions/cleanup/history',
    reveal: '/archived-sessions/cleanup/reveal',
  })
})

test('normalizeScan：从真实形状的扫描结果派生候选统计，不回显假数据', () => {
  assert.ok(scan)
  assert.equal(scan.scanId, 'scan-1')
  assert.equal(scan.available, true)
  assert.equal(scan.complete, true)
  assert.deepEqual(scan.summary, {
    sessions: 4, trashSessions: 1, orphanSessions: 3, liveLedgers: 3, ledgers: 3,
    candidateFiles: 7, candidateBytes: 4800, safeFiles: 4, safeBytes: 3300, reviewFiles: 3, reviewBytes: 1500,
  })
  assert.equal(scan.groups[0].status, 'trash')
  // 真实后端以毫秒时间戳表示删除时间；归一化必须保留数字，旧 ISO 字符串也兼容。
  assert.equal(scan.groups[0].deletedAt, 1797638400000)
  assert.match(C.formatDateTime(scan.groups[0].deletedAt), /^2026-12-19 /)
  const legacyIso = C.normalizeScan(makeRaw({ groups: [{ ...makeRaw().groups[0], deletedAt: '2026-12-19T00:00:00.000Z' }] }))
  assert.equal(legacyIso.groups[0].deletedAt, '2026-12-19T00:00:00.000Z')
  assert.equal(C.normalizeScan(makeRaw({ groups: [{ ...makeRaw().groups[0], deletedAt: 0 }] })).groups[0].deletedAt, null)
  assert.equal(C.normalizeScan(makeRaw({ groups: [{ ...makeRaw().groups[0], deletedAt: 'bad' }] })).groups[0].deletedAt, null)
  assert.equal(scan.groups[1].status, 'orphan')
  assert.equal(scan.groups[2].cwd, null)
  assert.equal(scan.groups[2].ledgerPresent, false)
  assert.equal(rows.length, 8)
  assert.equal(report.groupStatus, 'orphan')
  assert.equal(report.groupTitle, '无主甲')
  assert.equal(report.cwd, 'D:/work/alpha')
  assert.equal(report.ledgerPresent, true)
  assert.equal(report.allowed, true)
  assert.equal(o1app.tier, 'review')
  assert.equal(o1app.allowed, true)
  assert.equal(shared.allowed, false)
  assert.equal(gone.allowed, false)
  assert.equal(makefile.cwd, null)
  assert.equal(C.isSelectable(report), true)
  assert.equal(C.isSelectable(gone), false)
})

test('normalizeScan：畸形输入不抛错；complete / available 从严；summary 数值可由服务端覆盖', () => {
  for (const bad of [null, undefined, 0, 'x', [], [makeRaw()]]) assert.equal(C.normalizeScan(bad), null)
  const empty = C.normalizeScan({})
  assert.equal(empty.scanId, null)
  assert.equal(empty.complete, false)
  assert.equal(empty.available, true)
  assert.deepEqual(empty.groups, [])
  assert.equal(empty.summary.candidateFiles, 0)
  assert.equal(empty.summary.candidateBytes, 0)
  assert.equal(C.scanIsExecutable(empty), false)
  assert.equal(C.scanIsExecutable(scan), true)
  assert.equal(C.scanIsExecutable(null), false)
  const incomplete = C.normalizeScan(makeRaw({ complete: false }))
  assert.equal(incomplete.complete, false)
  assert.equal(C.scanIsExecutable(incomplete), false)
  assert.match(C.headerStatus(incomplete, false, null), /扫描不完整/)
  const unavailable = C.normalizeScan(makeRaw({ available: false }))
  assert.equal(unavailable.available, false)
  assert.equal(C.scanIsExecutable(unavailable), false)
  const overridden = C.normalizeScan(makeRaw({ summary: { candidateFiles: 99, candidateBytes: 12345, safeFiles: 'oops' } }))
  assert.equal(overridden.summary.candidateFiles, 99)
  assert.equal(overridden.summary.candidateBytes, 12345)
  assert.equal(overridden.summary.safeFiles, 4)
  assert.deepEqual(overridden.warnings, [])
  assert.deepEqual(C.normalizeScan(makeRaw({ warnings: ['一个目录读不了', 7] })).warnings, ['一个目录读不了', '7'])
})

test('normalizeRow：allowed 必须同时满足服务端放行、可审阅档位、校验和、路径、会话号', () => {
  const base = { sessionId: 's', path: 'D:/x/a.txt', name: 'a.txt', tier: 'safe', allowed: true, sha256: 'h', sizeNow: 1 }
  assert.equal(C.normalizeRow(base, {}).allowed, true)
  assert.equal(C.normalizeRow({ ...base, allowed: false }, {}).allowed, false)
  assert.equal(C.normalizeRow({ ...base, sha256: null }, {}).allowed, false)
  assert.equal(C.normalizeRow({ ...base, sha256: '' }, {}).allowed, false)
  assert.equal(C.normalizeRow({ ...base, path: '' }, {}).allowed, false)
  assert.equal(C.normalizeRow({ ...base, tier: 'protected' }, {}).allowed, false)
  assert.equal(C.normalizeRow({ ...base, tier: 'review' }, {}).allowed, true)
  assert.equal(C.normalizeRow({ ...base, tier: 'gone' }, {}).allowed, false)
  assert.equal(C.normalizeRow({ ...base, tier: 'weird' }, {}).allowed, false)
  assert.equal(C.normalizeRow({ ...base, tier: 'weird' }, {}).tier, 'protected')
  const noSession = C.normalizeRow({ ...base, sessionId: undefined }, {})
  assert.equal(noSession.sessionId, '')
  assert.equal(noSession.allowed, false)
  assert.equal(C.isSelectable(noSession), false)
  const derivedName = C.normalizeRow({ ...base, name: '' }, {})
  assert.equal(derivedName.name, 'a.txt')
  const groupCwd = C.normalizeRow(base, { cwd: 'D:/x', status: 'orphan', ledgerPresent: true })
  assert.equal(groupCwd.cwd, 'D:/x')
  assert.equal(groupCwd.groupStatus, 'orphan')
  assert.equal(groupCwd.ledgerPresent, true)
})

test('orphanStats / overviewProjectUsage：只统计无主区，只把可清理候选计入项目占用', () => {
  const s = C.orphanStats(scan)
  assert.equal(s.sessions, 3)
  assert.equal(s.rows.length, 8)
  assert.equal(s.files, 5)
  assert.equal(s.bytes, 4400)
  assert.equal(s.safeFiles, 3)
  assert.equal(s.safeBytes, 3200)
  assert.equal(s.reviewFiles, 2)
  assert.equal(s.reviewBytes, 1200)
  assert.equal(s.protectedFiles, 2)
  assert.equal(s.goneFiles, 1)
  assert.deepEqual(s.ledgerIds, ['orphan-1', 'orphan-3'])
  assert.deepEqual(C.orphanStats(null), { sessions: 0, rows: [], files: 0, bytes: 0, safeFiles: 0, safeBytes: 0, reviewFiles: 0, reviewBytes: 0, protectedFiles: 0, goneFiles: 0, ledgerIds: [] })

  const usage = C.overviewProjectUsage(scan)
  assert.deepEqual(usage, [
    { key: 'D:/work/beta', cwd: 'D:/work/beta', label: 'beta', safeFiles: 2, safeBytes: 3000, reviewFiles: 1, reviewBytes: 700, totalBytes: 3700 },
    { key: 'D:/work/alpha', cwd: 'D:/work/alpha', label: 'alpha', safeFiles: 2, safeBytes: 300, reviewFiles: 2, reviewBytes: 800, totalBytes: 1100 },
  ])
  // 只有受保护 / 已不存在文件的扫描：不应出现 0 字节的“项目占用”，UI 才能落到无候选提示。
  const onlyProtected = C.normalizeScan({ scanId: 's2', complete: true, groups: [{ sessionId: 'o', status: 'orphan', cwd: 'D:/x', files: [{ name: 'keep.txt', path: 'D:/x/keep.txt', tier: 'protected', allowed: false, sizeNow: 77 }] }] })
  assert.deepEqual(C.overviewProjectUsage(onlyProtected), [])
  assert.deepEqual(C.overviewProjectUsage(null), [])
  const noWs = C.normalizeScan({ scanId: 's3', complete: true, groups: [{ sessionId: 'o', status: 'orphan', cwd: null, files: [{ name: 'a.txt', path: 'D:/loose/a.txt', tier: 'safe', allowed: true, sha256: 'h', sizeNow: 42 }] }] })
  assert.equal(C.overviewProjectUsage(noWs)[0].label, '未归属工作区')
  assert.equal(C.overviewProjectUsage(noWs)[0].totalBytes, 42)
})

test('headerStatus：尚未扫描 / 加载 / 失败且有旧结果 / 有新结果 / 无候选 都如实描述', () => {
  assert.equal(C.headerStatus(null, false, null), '尚未扫描')
  assert.equal(C.headerStatus(null, true, null), '正在读取扫描结果…')
  assert.match(C.headerStatus(null, false, { code: 'NETWORK' }), /扫描未完成/)
  assert.match(C.headerStatus(scan, false, { code: 'NETWORK' }), /上一次的结果/)
  assert.equal(C.headerStatus(scan, true, null), '发现 7 个可清理候选，约 4.69 KB；每一步都会先向你确认')
  const none = C.normalizeScan({ scanId: 'e', complete: true, groups: [] })
  assert.equal(C.headerStatus(none, false, null), '暂未发现可清理的候选文件')
})

// ---------------------------------------------------------------- 无主文件工作区

test('筛选选项：工作区、扩展名大小写归一、无工作区/无扩展名哨兵', () => {
  assert.deepEqual(C.workspaceChoices(rows), [
    { value: 'D:/work/alpha', label: 'alpha' },
    { value: 'D:/work/beta', label: 'beta' },
    { value: C.CLEANUP_NO_WORKSPACE, label: '未归属工作区' },
  ])
  assert.deepEqual(C.extensionChoices(rows), [
    { value: C.CLEANUP_NO_WORKSPACE, label: '无扩展名' },
    { value: 'bin', label: 'BIN' },
    { value: 'json', label: 'JSON' },
    { value: 'log', label: 'LOG' },
    { value: 'md', label: 'MD' },
    { value: 'txt', label: 'TXT' },
  ])
  assert.equal(C.extOf('data.JSON'), 'json')
  assert.equal(C.extOf('.bashrc'), '')
  assert.equal(C.extOf('archive.tar.gz'), 'gz')
  assert.equal(C.extLabel(''), '无扩展名')
  assert.equal(C.workspaceLabel(null), '未归属工作区')
  assert.deepEqual(C.workspaceChoices([]), [])
  assert.deepEqual(C.extensionChoices([]), [])
})

test('filterOrphanFiles：搜索、工作区、风险档位、扩展名可独立或组合', () => {
  const f = (x) => ids(C.filterOrphanFiles(rows, x))
  assert.equal(f({}).length, 8)
  assert.deepEqual(f({ risk: 'safe' }), ['orphan-1/report.md', 'orphan-3/data.JSON', 'orphan-3/LICENSE'])
  assert.deepEqual(f({ risk: 'review' }), ['orphan-1/app.log', 'orphan-3/app.log'])
  assert.deepEqual(f({ risk: 'protected' }), ['orphan-1/shared.bin', 'orphan-2/Makefile'])
  assert.deepEqual(f({ risk: 'gone' }), ['orphan-1/gone.txt'])
  assert.deepEqual(f({ workspace: 'D:/work/alpha' }), ['orphan-1/report.md', 'orphan-1/app.log', 'orphan-1/shared.bin', 'orphan-1/gone.txt'])
  assert.deepEqual(f({ workspace: 'D:/work/beta' }), ['orphan-3/data.JSON', 'orphan-3/LICENSE', 'orphan-3/app.log'])
  assert.deepEqual(f({ workspace: C.CLEANUP_NO_WORKSPACE }), ['orphan-2/Makefile'])
  assert.deepEqual(f({ ext: 'log' }), ['orphan-1/app.log', 'orphan-3/app.log'])
  assert.deepEqual(f({ ext: 'json' }), ['orphan-3/data.JSON'])
  assert.deepEqual(f({ ext: C.CLEANUP_NO_WORKSPACE }), ['orphan-2/Makefile', 'orphan-3/LICENSE'])
  assert.deepEqual(f({ query: '  REPORT ' }), ['orphan-1/report.md'])
  assert.deepEqual(f({ query: '丙' }), ['orphan-3/data.JSON', 'orphan-3/LICENSE', 'orphan-3/app.log'])
  assert.deepEqual(f({ query: 'alpha' }), ['orphan-1/report.md', 'orphan-1/app.log', 'orphan-1/shared.bin', 'orphan-1/gone.txt'])
  assert.deepEqual(f({ query: 'orphan-2' }), ['orphan-2/Makefile'])
  assert.deepEqual(f({ query: 'd:/outside' }), ['orphan-2/Makefile'])
  assert.deepEqual(f({ query: '不存在' }), [])
  assert.deepEqual(f({ risk: 'safe', workspace: 'D:/work/beta', ext: 'json', query: 'data' }), ['orphan-3/data.JSON'])
  assert.deepEqual(f({ risk: 'protected', workspace: C.CLEANUP_NO_WORKSPACE }), ['orphan-2/Makefile'])
  assert.deepEqual(f({ risk: 'safe', workspace: 'D:/work/beta', ext: 'log' }), [])
  assert.deepEqual(f({ risk: 'review', ext: 'log', workspace: 'D:/work/alpha' }), ['orphan-1/app.log'])
  assert.deepEqual(C.filterOrphanFiles(null, {}), [])
})

test('sortFiles：默认按大小降序、名称自然排序、修改时间从新到旧（无时间排最后），且不改原数组', () => {
  const before = ids(rows)
  assert.deepEqual(ids(C.sortFiles(rows)), [
    'orphan-1/shared.bin', 'orphan-2/Makefile', 'orphan-3/LICENSE', 'orphan-3/data.JSON',
    'orphan-3/app.log', 'orphan-1/app.log', 'orphan-1/report.md', 'orphan-1/gone.txt',
  ])
  assert.deepEqual(ids(C.sortFiles(rows, 'size-desc')), ids(C.sortFiles(rows)))
  assert.deepEqual(ids(C.sortFiles(rows, 'name-asc')), [
    'orphan-3/app.log', 'orphan-1/app.log', 'orphan-3/data.JSON', 'orphan-1/gone.txt',
    'orphan-3/LICENSE', 'orphan-2/Makefile', 'orphan-1/report.md', 'orphan-1/shared.bin',
  ])
  assert.deepEqual(ids(C.sortFiles(rows, 'latest-desc')), [
    'orphan-1/app.log', 'orphan-3/app.log', 'orphan-3/data.JSON', 'orphan-1/report.md',
    'orphan-2/Makefile', 'orphan-1/gone.txt', 'orphan-1/shared.bin', 'orphan-3/LICENSE',
  ])
  assert.deepEqual(ids(rows), before, '原数组顺序不能被排序改写')
  const synth = [
    { name: 'file10.txt', path: 'D:/s/file10.txt', sizeNow: 1, mtime: null },
    { name: 'file2.txt', path: 'D:/s/file2.txt', sizeNow: 1, mtime: null },
    { name: 'file1.txt', path: 'D:/s/file1.txt', sizeNow: 1, mtime: null },
  ]
  assert.deepEqual(C.sortFiles(synth, 'name-asc').map((r) => r.name), ['file1.txt', 'file2.txt', 'file10.txt'])
  assert.deepEqual(C.sortFiles(null), [])
})

test('groupFilesBySession：按筛选后的行分组，保留顺序、标题、各档计数与总字节', () => {
  const groups = C.groupFilesBySession(rows)
  assert.deepEqual(groups.map((g) => g.sessionId), ['orphan-1', 'orphan-2', 'orphan-3'])
  const g1 = groups[0]
  assert.equal(g1.title, '无主甲')
  assert.equal(g1.cwd, 'D:/work/alpha')
  assert.equal(g1.status, 'orphan')
  assert.equal(g1.ledgerPresent, true)
  assert.deepEqual(g1.counts, { safe: 1, review: 1, protected: 1, gone: 1 })
  assert.equal(g1.bytes, 10729)
  assert.equal(groups[1].ledgerPresent, false)
  assert.equal(groups[1].cwd, null)
  assert.deepEqual(groups[1].counts, { safe: 0, review: 0, protected: 1, gone: 0 })
  assert.equal(groups[2].bytes, 3700)
  const onlyLogs = C.groupFilesBySession(C.filterOrphanFiles(rows, { ext: 'log' }))
  assert.deepEqual(onlyLogs.map((g) => g.sessionId), ['orphan-1', 'orphan-3'])
  assert.deepEqual(onlyLogs.map((g) => g.files.map((r) => r.name)), [['app.log'], ['app.log']])
  assert.deepEqual(C.groupFilesBySession(null), [])
})

test('toggleSelection：可清理文件逐个手动勾选/取消，受保护、已不存在、缺校验和都被拒绝', () => {
  let sel = {}
  let res = C.toggleSelection(sel, report)
  assert.equal(res.changed, true)
  assert.equal(res.notice, null)
  sel = res.selected
  assert.equal(sel[C.fileKey(report)], true)
  res = C.toggleSelection(sel, o1app)
  assert.equal(res.changed, true, '有变化的文件允许手动逐个选中')
  sel = res.selected
  assert.equal(sel[C.fileKey(o1app)], true)
  const snapshot = { ...sel }
  for (const blocked of [shared, gone]) {
    res = C.toggleSelection(sel, blocked)
    assert.equal(res.changed, false)
    assert.match(res.notice, /^不可选择：/)
    assert.deepEqual(res.selected, snapshot)
  }
  res = C.toggleSelection(sel, { ...report, sha256: null, path: 'D:/work/alpha/nosha.txt' })
  assert.equal(res.changed, false)
  assert.match(res.notice, /缺少校验信息/)
  res = C.toggleSelection(sel, null)
  assert.equal(res.changed, false)
  assert.ok(res.notice)
  res = C.toggleSelection(sel, report)
  assert.equal(res.changed, true)
  assert.equal(res.notice, null)
  assert.equal(res.selected[C.fileKey(report)], undefined)
  assert.equal(res.selected[C.fileKey(o1app)], true, '取消一个不能影响其他已选')
  assert.deepEqual(sel, snapshot, '旧选择对象不可被就地改写')
})

test('toggleSelection：默认上限恰好 500；到上限后第 501 个被拒且选择不变', () => {
  const bulk = []
  for (let i = 0; i < 501; i++) bulk.push({ sessionId: 'bulk', path: 'D:/bulk/f' + i + '.txt', name: 'f' + i + '.txt', tier: 'safe', allowed: true, sha256: 'h' + i, sizeNow: 1 })
  let sel = {}
  for (let i = 0; i < C.CLEANUP_MAX_FILES; i++) {
    const res = C.toggleSelection(sel, bulk[i])
    assert.equal(res.changed, true, '第 ' + (i + 1) + ' 个应当可选中')
    sel = res.selected
  }
  assert.equal(Object.keys(sel).length, 500)
  const overflow = C.toggleSelection(sel, bulk[500])
  assert.equal(overflow.changed, false)
  assert.equal(overflow.notice, '一次最多选择 500 个文件，已经到达上限。')
  assert.equal(Object.keys(overflow.selected).length, 500)
  assert.deepEqual(sel, overflow.selected)
  // 自定义上限同样生效（边界用较小数字验证）
  let small = {}
  small = C.toggleSelection(small, report, 2).selected
  small = C.toggleSelection(small, dataJson, 2).selected
  const third = C.toggleSelection(small, license, 2)
  assert.equal(third.changed, false)
  assert.match(third.notice, /最多选择 2 个文件/)
})

test('selectSafeIn：批量只选未改动文件；有变化文件只计数不勾选；配额/提示如实', () => {
  let res = C.selectSafeIn({}, rows)
  assert.equal(res.added, 3)
  assert.equal(res.limited, 0)
  assert.equal(res.reviewSkipped, 2)
  assert.equal(res.protectedSkipped, 3, '受保护 2 + 已不存在 1 都不可选')
  assert.equal(res.notice, '已选中 3 个未改动文件；2 个有变化或需确认的文件不会自动选中，需要逐个手动勾选。')
  const picked = C.selectedRows(rows, res.selected)
  assert.deepEqual(ids(picked).sort(), ['orphan-1/report.md', 'orphan-3/LICENSE', 'orphan-3/data.JSON'].sort())
  assert.ok(picked.every((r) => r.tier === 'safe'))
  assert.equal(picked.length, 3)
  assert.equal(C.selectionStats(rows, res.selected).bytes, 3200)

  const reviewOnly = rows.filter((r) => r.tier === 'review')
  res = C.selectSafeIn({}, reviewOnly)
  assert.equal(res.added, 0)
  assert.equal(res.reviewSkipped, 2)
  assert.equal(res.notice, '当前结果里没有可自动选中的未改动文件；2 个有变化或需确认的文件需要逐个手动勾选。')
  assert.deepEqual(res.selected, {})

  res = C.selectSafeIn({}, rows.filter((r) => r.tier === 'protected' || r.tier === 'gone'))
  assert.equal(res.added, 0)
  assert.equal(res.reviewSkipped, 0)
  assert.equal(res.notice, '当前结果里没有可选择的未改动文件。')
  assert.deepEqual(res.selected, {})

  res = C.selectSafeIn({}, rows, 2)
  assert.equal(res.added, 2)
  assert.equal(res.limited, 1)
  assert.equal(res.notice, '一次最多选择 2 个文件，已选满上限；还有 1 个未改动文件没有选上。')
  assert.deepEqual(ids(C.selectedRows(rows, res.selected)), ['orphan-1/report.md', 'orphan-3/data.JSON'])

  // 已手动选中的有变化文件在批量选未改动时原样保留。
  const manual = C.toggleSelection({}, o1app).selected
  res = C.selectSafeIn(manual, rows, 4)
  assert.equal(res.added, 3)
  assert.equal(res.limited, 0)
  assert.equal(res.selected[C.fileKey(o1app)], true)
  assert.equal(Object.keys(res.selected).length, 4)
  assert.equal(C.selectionStats(rows, res.selected).reviewCount, 1)

  // 再次批量选择不应重复添加，也不应有新增提示。
  res = C.selectSafeIn(res.selected, rows)
  assert.equal(res.added, 0)
  assert.equal(res.limited, 0)
  assert.equal(Object.keys(res.selected).length, 4)
})

test('selectedRows / selectionStats：伪造的选择键不能夹带不可清理文件，超限可检出', () => {
  let sel = {}
  for (const r of [report, o1app, dataJson]) sel = C.toggleSelection(sel, r).selected
  const forged = { ...sel, [C.fileKey(shared)]: true, [C.fileKey(gone)]: true, 'ghost\u0000D:/ghost': true }
  const picked = C.selectedRows(rows, forged)
  assert.deepEqual(ids(picked), ['orphan-1/report.md', 'orphan-1/app.log', 'orphan-3/data.JSON'])
  assert.deepEqual(C.selectionStats(rows, forged), { count: 3, bytes: 1700, safeCount: 2, reviewCount: 1, overLimit: false })
  assert.deepEqual(C.selectedRows(rows, null), [])
  assert.deepEqual(C.selectionStats(rows, null), { count: 0, bytes: 0, safeCount: 0, reviewCount: 0, overLimit: false })
  const bulk = []
  const bulkSel = {}
  for (let i = 0; i < 501; i++) {
    const r = { sessionId: 'bulk', path: 'D:/bulk/f' + i + '.txt', name: 'f' + i + '.txt', tier: 'safe', allowed: true, sha256: 'h' + i, sizeNow: 2 }
    bulk.push(r)
    bulkSel[C.fileKey(r)] = true
  }
  const stats = C.selectionStats(bulk, bulkSel)
  assert.equal(stats.count, 501)
  assert.equal(stats.bytes, 1002)
  assert.equal(stats.overLimit, true)
  assert.equal(Object.keys(C.toggleSelection(bulkSel, bulk[0]).selected).length, 500, '取消一个后回到上限之内')
})

// ---------------------------------------------------------------- 计划 / 确认 / 执行

const expectedCleanup = [
  { sessionId: 'orphan-1', path: 'D:/work/alpha/report.md', sha256: 'h-o1' },
  { sessionId: 'orphan-1', path: 'D:/work/alpha/app.log', sha256: 'h-o2' },
  { sessionId: 'orphan-3', path: 'D:/work/beta/data.JSON', sha256: 'h-p1' },
  { sessionId: 'orphan-3', path: 'D:/work/beta/LICENSE', sha256: 'h-p2' },
  { sessionId: 'orphan-3', path: 'D:/work/beta/app.log', sha256: 'h-p3' },
]

test('buildCleanupList / buildPlanRequest：只提交可清理行，去重、剔除残缺项、省略空动作', () => {
  const list = C.buildCleanupList(rows)
  assert.deepEqual(list, expectedCleanup)
  assert.deepEqual(Object.keys(list[0]).sort(), ['path', 'sessionId', 'sha256'])
  assert.equal(C.buildCleanupList(rows.filter((r) => r.tier === 'protected' || r.tier === 'gone')).length, 0)
  assert.equal(C.buildCleanupList([report, report]).length, 1)
  assert.equal(C.buildCleanupList([{ ...report, sessionId: 'orphan-1', sha256: '' }]).length, 0)
  assert.deepEqual(C.buildCleanupList(null), [])

  const body = C.buildPlanRequest({ scanId: 'scan-1', cleanup: list })
  assert.deepEqual(body, { scanId: 'scan-1', cleanup: expectedCleanup })
  assert.equal('purgeSessionIds' in body, false)
  assert.equal('removeOrphanLedgerIds' in body, false)

  assert.deepEqual(C.buildPlanRequest({ scanId: 'scan-1', purgeSessionIds: ['trash-1', 'trash-1', '', null], cleanup: [...list, { sessionId: 'orphan-1', path: list[0].path, sha256: 'h-o1' }, { sessionId: 'x', path: 'D:/x/y', sha256: '' }, { sessionId: '', path: 'D:/x/z', sha256: 'h' }], removeOrphanLedgerIds: ['orphan-1', 'orphan-1', 'orphan-3'] }), {
    scanId: 'scan-1', purgeSessionIds: ['trash-1'], cleanup: expectedCleanup, removeOrphanLedgerIds: ['orphan-1', 'orphan-3'],
  })
  assert.deepEqual(C.buildPlanRequest({ scanId: 'scan-1', cleanup: [] }), { scanId: 'scan-1' })
  assert.deepEqual(C.buildPlanRequest(), { scanId: '' })
})

test('validatePlanRequest：缺扫描号、空动作、超过 500 文件都给出可读原因', () => {
  assert.equal(C.validatePlanRequest(null), '缺少扫描编号，请重新扫描后再试。')
  assert.equal(C.validatePlanRequest({}), '缺少扫描编号，请重新扫描后再试。')
  assert.equal(C.validatePlanRequest({ scanId: 'scan-1' }), '还没有选择任何要清理的内容。')
  assert.equal(C.validatePlanRequest({ scanId: 'scan-1', cleanup: [] }), '还没有选择任何要清理的内容。')
  assert.equal(C.planRequestHasAction({ scanId: 'scan-1', removeOrphanLedgerIds: ['orphan-1'] }), true)
  assert.equal(C.planRequestHasAction({ scanId: 'scan-1', purgeSessionIds: ['trash-1'] }), true)
  assert.equal(C.planRequestHasAction({ scanId: 'scan-1' }), false)
  const okBody = { scanId: 'scan-1', cleanup: expectedCleanup }
  assert.equal(C.validatePlanRequest(okBody), null)
  assert.equal(C.validatePlanRequest({ scanId: 'scan-1', removeOrphanLedgerIds: ['orphan-1'] }), null)
  assert.equal(C.validatePlanRequest({ scanId: 'scan-1', purgeSessionIds: ['trash-1'] }), null)
  const tooMany = Array.from({ length: 501 }, (_, i) => ({ sessionId: 's', path: 'D:/s/f' + i, sha256: 'h' + i }))
  assert.equal(C.validatePlanRequest({ scanId: 'scan-1', cleanup: tooMany.slice(0, 500) }), null)
  assert.equal(C.validatePlanRequest({ scanId: 'scan-1', cleanup: tooMany }), '一次最多清理 500 个文件，请减少选择后再生成计划。')
})

test('buildOrphanPlanRequest：默认绝不附带移除账本，只有显式给出 ledgerIds 才带上', () => {
  const base = C.buildOrphanPlanRequest({ scanId: 'scan-1', rows })
  assert.deepEqual(base, { scanId: 'scan-1', cleanup: expectedCleanup })
  assert.equal('removeOrphanLedgerIds' in base, false)
  assert.equal('purgeSessionIds' in base, false)
  const withLedgers = C.buildOrphanPlanRequest({ scanId: 'scan-1', rows, ledgerIds: C.orphanStats(scan).ledgerIds })
  assert.deepEqual(withLedgers, { scanId: 'scan-1', cleanup: expectedCleanup, removeOrphanLedgerIds: ['orphan-1', 'orphan-3'] })
})

test('normalizePlan：兼容契约的扁平响应，保留计划号、动作、条目与计数', () => {
  const raw = {
    ok: true, planId: 'plan-1', scanId: 'scan-1', createdAt: '2026-12-21T04:01:00.000Z', expiresAt: '2026-12-21T04:11:00.000Z', requiresReview: true,
    actions: {
      purgeSessionIds: ['trash-1'],
      cleanup: [{ sessionId: 'orphan-1', path: 'D:/work/alpha/report.md', sha256: 'h-o1' }],
      removeOrphanLedgerIds: ['orphan-1'],
    },
    items: [{ sessionId: 'orphan-1', path: 'D:/work/alpha/report.md', name: 'report.md', tier: 'safe', allowed: true, sha256: 'h-o1', sizeNow: 200, reason: 'unchanged', groupStatus: 'orphan', title: '无主甲' }],
    counts: { purgeSessions: 1, cleanupFiles: 1, cleanupBytes: 200, safeFiles: 1, reviewFiles: 0, removeLedgers: 1 },
  }
  const plan = C.normalizePlan(raw)
  assert.equal(plan.planId, 'plan-1')
  assert.equal(plan.scanId, 'scan-1')
  assert.equal(plan.createdAt, raw.createdAt)
  assert.equal(plan.expiresAt, raw.expiresAt)
  assert.equal(plan.requiresReview, true)
  assert.deepEqual(plan.actions, raw.actions)
  assert.deepEqual(plan.counts, raw.counts)
  assert.equal(plan.items.length, 1)
  assert.equal(plan.items[0].tier, 'safe')
  assert.equal(plan.items[0].allowed, true)
  assert.equal(plan.items[0].groupStatus, 'orphan')
  assert.equal(plan.items[0].groupTitle, '无主甲')
  assert.equal(plan.items[0].sizeNow, 200)

  for (const bad of [null, undefined, 'x', [], {}]) assert.equal(C.normalizePlan(bad), null)
  assert.equal(C.normalizePlan({ planId: '' }), null)
})

test('normalizePlan：缺 counts 时自行派生；条目里有 review 就强制要求确认；畸形动作被清洗', () => {
  const plan = C.normalizePlan({
    planId: 'plan-2', requiresReview: false,
    actions: { purgeSessionIds: ['a', 'a', '', 7], cleanup: [{ sessionId: 's', path: 'D:/x/r.txt' }, { sessionId: '', path: 'D:/x/bad' }, null], removeOrphanLedgerIds: ['l', 'l'] },
    items: [
      { sessionId: 's', path: 'D:/x/s.txt', name: 's.txt', tier: 'safe', allowed: true, sha256: 'h1', sizeNow: 12 },
      { sessionId: 's', path: 'D:/x/r.txt', name: 'r.txt', tier: 'review', allowed: true, sha256: 'h2', sizeNow: 8, reason: 'changed' },
    ],
  })
  assert.equal(plan.requiresReview, true, 'review 条目存在时，即使后端标志缺失也不能跳过确认')
  assert.deepEqual(plan.actions.purgeSessionIds, ['a'])
  assert.deepEqual(plan.actions.removeOrphanLedgerIds, ['l'])
  assert.deepEqual(plan.actions.cleanup, [{ sessionId: 's', path: 'D:/x/r.txt', sha256: '' }])
  assert.deepEqual(plan.counts, { purgeSessions: 1, cleanupFiles: 2, cleanupBytes: 20, safeFiles: 1, reviewFiles: 1, removeLedgers: 1 })
  assert.equal(plan.items[0].groupStatus, 'trash')
  assert.equal(plan.createdAt, null)
  assert.equal(plan.expiresAt, null)

  const bare = C.normalizePlan({ planId: 'p-bare', requiresReview: false, items: [] })
  assert.equal(bare.requiresReview, false)
  assert.deepEqual(bare.counts, { purgeSessions: 0, cleanupFiles: 0, cleanupBytes: 0, safeFiles: 0, reviewFiles: 0, removeLedgers: 0 })
  const reviewFlagOnly = C.normalizePlan({ planId: 'p-review', requiresReview: true, items: [] })
  assert.equal(reviewFlagOnly.requiresReview, true, '后端明确要求确认时同样不能跳过')
})

test('canSendExecute / buildExecuteBody：确认前不能执行，只有显式 true 才附带 confirmReview', () => {
  const needs = C.normalizePlan({ planId: 'plan-r', requiresReview: true, items: [] })
  const plain = C.normalizePlan({ planId: 'plan-s', requiresReview: false, items: [] })
  assert.equal(C.canSendExecute(needs, false), false)
  assert.equal(C.canSendExecute(needs, undefined), false)
  assert.equal(C.canSendExecute(needs, 'true'), false)
  assert.equal(C.canSendExecute(needs, 1), false)
  assert.equal(C.canSendExecute(needs, true), true)
  assert.equal(C.canSendExecute(plain, false), true)
  assert.equal(C.canSendExecute(plain, undefined), true)
  assert.equal(C.canSendExecute(null, true), false)
  assert.equal(C.canSendExecute({}, true), false)
  assert.deepEqual(C.buildExecuteBody(needs, false), { planId: 'plan-r' })
  assert.deepEqual(C.buildExecuteBody(needs, undefined), { planId: 'plan-r' })
  assert.deepEqual(C.buildExecuteBody(needs, 'true'), { planId: 'plan-r' })
  assert.deepEqual(C.buildExecuteBody(needs, true), { planId: 'plan-r', confirmReview: true })
  assert.deepEqual(C.buildExecuteBody(plain, true), { planId: 'plan-s' })
  assert.deepEqual(C.buildExecuteBody(plain, false), { planId: 'plan-s' })
  assert.deepEqual(C.buildExecuteBody(null, true), { planId: '' })
})

// ---------------------------------------------------------------- 结果 / 历史 / 错误

test('normalizeResult：保留真实结果字段，缺失计数归零，未知状态按失败处理', () => {
  const res = C.normalizeResult(RAW_RESULT)
  assert.equal(res.id, 'run-1')
  assert.equal(res.at, RAW_RESULT.at)
  assert.equal(res.durationMs, 850)
  assert.equal(res.status, 'completed')
  assert.deepEqual(res.counts, RAW_RESULT.counts)
  assert.deepEqual(res.sessions, RAW_RESULT.sessions.map((s) => ({ ...s, error: null })))
  assert.deepEqual(res.items, RAW_RESULT.items.map((it) => ({ ...it, reason: null, error: null })))
  assert.deepEqual(res.ledgers, RAW_RESULT.ledgers.map((l) => ({ ...l, error: null })))
  assert.deepEqual(res.warnings, [])
  assert.equal(C.normalizeResult(null), null)
  assert.equal(C.normalizeResult(undefined), null)

  const odd = C.normalizeResult({
    status: 'partial',
    counts: { cleanedFiles: 1, skippedFiles: 1, freedBytes: 10 },
    sessions: [{ sessionId: 's1', status: 'weird' }],
    items: [{ sessionId: 's1', path: 'D:/x/z.txt', status: 'skipped', reason: 'changed' }, { sessionId: 's1', path: 'D:/x/q.txt', status: 'weird' }, null],
    ledgers: [{ sessionId: 's1', status: 'weird' }],
    warnings: [1, 'warn'],
  })
  assert.equal(odd.status, 'partial')
  assert.deepEqual(odd.counts, { purgeSessions: 0, cleanedFiles: 1, skippedFiles: 1, failedFiles: 0, freedBytes: 10, removedLedgers: 0, failedLedgers: 0 })
  assert.equal(odd.items.length, 2)
  assert.equal(odd.items[0].name, 'z.txt')
  assert.equal(odd.items[0].status, 'skipped')
  assert.equal(odd.items[0].reason, 'changed')
  assert.equal(odd.items[0].error, null)
  assert.equal(odd.items[1].name, 'q.txt')
  assert.equal(odd.items[1].status, 'failed')
  assert.equal(odd.sessions[0].status, 'failed')
  assert.equal(odd.ledgers[0].status, 'failed')
  assert.deepEqual(odd.warnings, ['1', 'warn'])
  assert.equal(odd.id, null)
  assert.equal(odd.durationMs, null)

  const empty = C.normalizeResult({})
  assert.equal(empty.status, 'failed')
  assert.deepEqual(empty.counts, { purgeSessions: 0, cleanedFiles: 0, skippedFiles: 0, failedFiles: 0, freedBytes: 0, removedLedgers: 0, failedLedgers: 0 })
  assert.deepEqual(empty.sessions, [])
  assert.deepEqual(empty.items, [])
  assert.deepEqual(empty.ledgers, [])
  assert.deepEqual(empty.warnings, [])
})

test('result helpers：无主会话正常标记不算异常；跳过/失败/警告才标成需注意', () => {
  const clean = C.normalizeResult(RAW_RESULT)
  assert.equal(C.resultHasTrouble(clean), false)
  assert.equal(C.resultHeadline(clean), '清理完成')
  assert.equal(C.resultSummaryText(clean), '删除 1 个会话 · 清理 1 个文件 · 释放 300 B · 移除 1 个账本')
  assert.equal(C.historySummaryText(clean), C.resultSummaryText(clean))
  // 服务端对「只清掉无主会话残留文件、保留会话本身」会记一条 status='orphan'，这是预期结果。
  const mixedOk = C.normalizeResult({ ...RAW_RESULT, sessions: [...RAW_RESULT.sessions, { sessionId: 'orphan-1', status: 'orphan' }] })
  assert.equal(C.resultHasTrouble(mixedOk), false, '已删除回收站会话 + 仅清理无主文件也是干净完成')
  assert.equal(C.resultHeadline(mixedOk), '清理完成')
  const orphanOnlyRaw = {
    ...RAW_RESULT, id: 'run-orphan', status: 'completed',
    counts: { purgeSessions: 0, cleanedFiles: 1, skippedFiles: 0, failedFiles: 0, freedBytes: 200, removedLedgers: 0, failedLedgers: 0 },
    sessions: [{ sessionId: 'orphan-1', title: '无主甲', status: 'orphan' }],
    items: [{ sessionId: 'orphan-1', path: 'D:/work/alpha/report.md', name: 'report.md', status: 'removed' }],
    ledgers: [], warnings: [],
  }
  const orphanOnly = C.normalizeResult(orphanOnlyRaw)
  assert.equal(orphanOnly.status, 'completed')
  assert.equal(C.resultHasTrouble(orphanOnly), false, '纯无主文件清理完成不应被误报为有异常')
  assert.equal(C.resultHeadline(orphanOnly), '清理完成')
  assert.equal(C.resultSummaryText(orphanOnly), '删除 0 个会话 · 清理 1 个文件 · 释放 200 B · 无主会话仅清理文件，未删除会话')
  assert.equal(C.historySummaryText(orphanOnly), C.resultSummaryText(orphanOnly))
  assert.equal(C.resultHasTrouble(C.normalizeResult({ ...orphanOnlyRaw, status: 'partial' })), true)
  assert.equal(C.resultHasTrouble(C.normalizeResult({ ...orphanOnlyRaw, counts: { ...orphanOnlyRaw.counts, skippedFiles: 1 } })), true)
  assert.equal(C.resultHasTrouble(C.normalizeResult({ ...orphanOnlyRaw, warnings: ['历史写入失败'] })), true)
  assert.equal(C.resultHasTrouble(null), true)
  assert.equal(C.resultHeadline(null), '没有清理结果')
  assert.equal(C.resultSummaryText(null), '没有结果')

  const partial = C.normalizeResult({ ...RAW_RESULT, status: 'partial' })
  assert.equal(C.resultHasTrouble(partial), true)
  assert.equal(C.resultHeadline(partial), '清理部分完成')
  const failed = C.normalizeResult({ ...RAW_RESULT, status: 'failed' })
  assert.equal(C.resultHasTrouble(failed), true)
  assert.equal(C.resultHeadline(failed), '清理失败')

  const skipped = C.normalizeResult({ ...RAW_RESULT, counts: { ...RAW_RESULT.counts, skippedFiles: 1 } })
  assert.equal(C.resultHasTrouble(skipped), true)
  assert.equal(C.resultHeadline(skipped), '清理已执行，但有需要注意的项')

  const variants = [
    { ...RAW_RESULT, counts: { ...RAW_RESULT.counts, failedFiles: 2 } },
    { ...RAW_RESULT, counts: { ...RAW_RESULT.counts, failedLedgers: 1 } },
    { ...RAW_RESULT, sessions: [{ sessionId: 'trash-1', status: 'failed', error: 'busy' }] },
    { ...RAW_RESULT, sessions: [{ sessionId: 'trash-1', status: 'unknown-state' }] },
    { ...RAW_RESULT, items: [{ sessionId: 'orphan-1', path: 'D:/x/r', status: 'skipped' }] },
    { ...RAW_RESULT, items: [{ sessionId: 'orphan-1', path: 'D:/x/r', status: 'failed' }] },
    { ...RAW_RESULT, ledgers: [{ sessionId: 'orphan-1', status: 'skipped' }] },
    { ...RAW_RESULT, warnings: ['历史写入失败'] },
  ]
  for (const raw of variants) {
    const r = C.normalizeResult(raw)
    assert.equal(C.resultHasTrouble(r), true, JSON.stringify(raw.counts || raw.warnings || raw.sessions || raw.items || raw.ledgers))
    assert.equal(C.resultHeadline(r), '清理已执行，但有需要注意的项')
  }
  assert.equal(C.resultSummaryText(C.normalizeResult({ counts: { purgeSessions: 2, cleanedFiles: 3, freedBytes: 2048, skippedFiles: 1, failedFiles: 2, removedLedgers: 1, failedLedgers: 1 } })), '删除 2 个会话 · 清理 3 个文件 · 释放 2.00 KB · 跳过 1 个文件 · 2 个文件失败 · 移除 1 个账本 · 1 个账本移除失败')
})

test('normalizeHistoryResponse：保留服务端从新到旧的顺序；无记录就是空；警告与坏条目如实上报', () => {
  const newer = C.normalizeResult({ ...RAW_RESULT, id: 'run-new', at: '2026-12-21T05:00:00.000Z' })
  const older = C.normalizeResult({ ...RAW_RESULT, id: 'run-old', at: '2026-12-20T05:00:00.000Z', status: 'partial' })
  const good = C.normalizeHistoryResponse({ ok: true, items: [newer, older] })
  assert.equal(good.ok, true)
  assert.equal(good.invalid, false)
  assert.equal(good.warning, null)
  assert.deepEqual(good.items.map((x) => x.id), ['run-new', 'run-old'], '客户端不能重排或伪造历史')
  assert.equal(good.items[1].status, 'partial')

  const none = C.normalizeHistoryResponse({ ok: true, items: [] })
  assert.deepEqual(none, { ok: true, items: [], warning: null, invalid: false })

  const warned = C.normalizeHistoryResponse({ ok: true, items: [RAW_RESULT], warning: '只保留了最近 50 条' })
  assert.equal(warned.warning, '只保留了最近 50 条')
  assert.equal(warned.items.length, 1)

  const dirty = C.normalizeHistoryResponse({ ok: true, items: [RAW_RESULT, {}, null, 'junk'] })
  assert.equal(dirty.items.length, 2)
  assert.equal(dirty.items[0].id, 'run-1')
  assert.equal(dirty.items[1].status, 'failed')
  assert.equal(dirty.warning, '有 2 条清理记录无法识别，已忽略。')
  const both = C.normalizeHistoryResponse({ ok: true, items: [RAW_RESULT, null], warning: '只保留了最近 50 条' })
  assert.equal(both.warning, '只保留了最近 50 条 有 1 条清理记录无法识别，已忽略。')

  assert.equal(C.normalizeHistoryResponse({ ok: true }).items.length, 0)
  const flagged = C.normalizeHistoryResponse({ ok: false, items: [] })
  assert.equal(flagged.ok, false)
  assert.equal(flagged.invalid, false)

  for (const bad of [null, 'html', 3, [RAW_RESULT], []]) {
    const r = C.normalizeHistoryResponse(bad)
    assert.equal(r.invalid, true)
    assert.equal(r.ok, false)
    assert.deepEqual(r.items, [])
    assert.equal(typeof r.warning, 'string')
    assert.ok(r.warning.length > 0)
  }
})

test('formatBytes / formatDateTime / formatDuration / statusLabel：未知值显示占位符，不编造数字', () => {
  assert.equal(C.formatBytes(0), '0 B')
  assert.equal(C.formatBytes(300), '300 B')
  assert.equal(C.formatBytes(1023.6), '1024 B')
  assert.equal(C.formatBytes(1024), '1.00 KB')
  assert.equal(C.formatBytes(1536), '1.50 KB')
  assert.equal(C.formatBytes(4800), '4.69 KB')
  assert.equal(C.formatBytes(1024 * 1024), '1.00 MB')
  assert.equal(C.formatBytes(15 * 1024 * 1024), '15.0 MB')
  assert.equal(C.formatBytes(200 * 1024), '200 KB')
  assert.equal(C.formatBytes(1024 ** 3), '1.00 GB')
  assert.equal(C.formatBytes(1024 ** 4), '1.00 TB')
  assert.equal(C.formatBytes(-1), '—')
  assert.equal(C.formatBytes(NaN), '—')
  assert.equal(C.formatBytes(undefined), '—')
  assert.equal(C.formatBytes('abc'), '—')

  assert.equal(C.formatDateTime(null), '时间未知')
  assert.equal(C.formatDateTime('not-a-date'), '时间未知')
  assert.match(C.formatDateTime('2026-12-21T04:05:06.000Z'), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
  assert.equal(C.formatDuration(850), '850 ms')
  assert.equal(C.formatDuration(1500), '1.5 s')
  assert.equal(C.formatDuration(65000), '1 分 5 秒')
  assert.equal(C.formatDuration(-5), '—')
  assert.equal(C.formatDuration('x'), '—')
  assert.equal(C.statusLabel('completed'), '已完成')
  assert.equal(C.statusLabel('partial'), '部分完成')
  assert.equal(C.statusLabel('failed'), '失败')
  assert.equal(C.statusLabel('purged'), '已删除')
  assert.equal(C.statusLabel('orphan'), '无主会话（仅清理文件）')
  assert.equal(C.statusLabel('removed'), '已移除')
  assert.equal(C.statusLabel('skipped'), '已跳过')
  assert.equal(C.statusLabel(''), '未知')
  assert.equal(C.tierMeta('safe').label, '未改动')
  assert.equal(C.tierMeta('review').label, '有变化')
  assert.equal(C.tierMeta('protected').label, '受保护')
  assert.equal(C.tierMeta('gone').label, '已不存在')
  assert.equal(C.tierMeta('weird').label, '未知')
  assert.match(C.reasonText('changed'), /需要你确认/)
  assert.match(C.reasonText('shared'), /受保护/)
  assert.match(C.reasonText('custom-reason'), /custom-reason/)
  assert.equal(C.reasonText(''), '未提供原因')
})

test('清理错误：过期/陈旧/已用过/忙碌/需确认/网络/5xx 都有可读中文，且分类正确', () => {
  for (const code of ['DSM_CLEANUP_SCAN_EXPIRED', 'DSM_CLEANUP_PLAN_EXPIRED', 'DSM_CLEANUP_PLAN_USED', 'DSM_CLEANUP_PLAN_STALE', 'DSM_CLEANUP_INCOMPLETE', 'DSM_CLEANUP_REVIEW_REQUIRED', 'DSM_CLEANUP_BUSY', 'DSM_CLEANUP_INVALID', 'DSM_CLEANUP_NOT_FOUND', 'NETWORK', 'BAD_RESPONSE']) {
    const text = C.describeCleanupError({ code })
    assert.equal(text, C.CLEANUP_ERROR_TEXT[code])
    assert.match(text, /[\u4e00-\u9fff]/, code + ' 必须是中文可读提示')
    assert.equal(C.cleanupErrorCode({ code }), code)
  }
  assert.match(C.describeCleanupError({ code: 'DSM_CLEANUP_PLAN_EXPIRED' }), /已过期/)
  assert.match(C.describeCleanupError({ code: 'DSM_CLEANUP_PLAN_EXPIRED' }), /没有删除任何内容/)
  assert.match(C.describeCleanupError({ code: 'DSM_CLEANUP_PLAN_USED' }), /已经执行过/)
  assert.match(C.describeCleanupError({ code: 'DSM_CLEANUP_BUSY' }), /另一个清理任务正在执行/)
  assert.match(C.describeCleanupError({ code: 'DSM_CLEANUP_BUSY' }), /没有做任何改动/)
  assert.match(C.describeCleanupError({ code: 'DSM_CLEANUP_REVIEW_REQUIRED' }), /勾选确认/)
  assert.match(C.describeCleanupError({ code: 'DSM_CLEANUP_SCAN_EXPIRED' }), /重新扫描/)
  assert.match(C.describeCleanupError({ code: 'NETWORK' }), /无法连接到 DSH 服务/)
  assert.match(C.describeCleanupError({ code: 'HTTP_503' }), /服务暂时出错/)
  assert.match(C.describeCleanupError({ code: 'DSM_CLEANUP_PLAN_STALE', message: 'stale plan' }), /没有删除任何内容/)
  assert.match(C.describeCleanupError({ status: 404 }), /没有找到清理接口/)
  assert.match(C.describeCleanupError({ status: 500 }), /本次操作可能没有完成/)
  assert.match(C.describeCleanupError({ status: 502 }), /服务暂时出错/)
  assert.match(C.describeCleanupError({ message: 'plain failure' }), /plain failure/)
  assert.match(C.describeCleanupError({ code: 'DSM_CLEANUP_SOMETHING_NEW', message: '细节' }), /清理服务拒绝了本次操作：细节/)
  assert.match(C.describeCleanupError('DSM_CLEANUP_BUSY'), /另一个清理任务正在执行/)
  assert.match(C.describeCleanupError({ status: 400, code: 'DSM_CLEANUP_UNKNOWN' }), /清理服务拒绝了本次操作/)
  assert.ok(C.describeCleanupError(null).length > 0)
  assert.equal(C.cleanupErrorCode({ message: '  DSM_CLEANUP_PLAN_STALE  ' }), 'DSM_CLEANUP_PLAN_STALE')
  assert.equal(C.cleanupErrorCode({ message: 'ordinary' }), '')
  assert.equal(C.cleanupErrorCode(null), '')

  for (const code of ['DSM_CLEANUP_SCAN_EXPIRED', 'DSM_CLEANUP_PLAN_EXPIRED', 'DSM_CLEANUP_PLAN_USED', 'DSM_CLEANUP_PLAN_STALE', 'DSM_CLEANUP_INCOMPLETE']) {
    assert.equal(C.isStaleCleanupError(code), true, code)
    assert.equal(C.isStaleCleanupError({ code }), true, code)
  }
  for (const code of ['DSM_CLEANUP_BUSY', 'NETWORK', 'DSM_CLEANUP_REVIEW_REQUIRED', 'HTTP_409']) assert.equal(C.isStaleCleanupError(code), false, code)
  assert.equal(C.isBusyCleanupError('DSM_CLEANUP_BUSY'), true)
  assert.equal(C.isBusyCleanupError({ code: 'DSM_CLEANUP_BUSY' }), true)
  assert.equal(C.isBusyCleanupError('DSM_CLEANUP_PLAN_EXPIRED'), false)
  for (const code of ['NETWORK', 'BAD_RESPONSE', 'HTTP_500', 'HTTP_503']) assert.equal(C.isUncertainCleanupError(code), true, code)
  for (const code of ['DSM_CLEANUP_BUSY', 'DSM_CLEANUP_PLAN_EXPIRED', 'HTTP_409', 'HTTP_400']) assert.equal(C.isUncertainCleanupError(code), false, code)
})

// ---------------------------------------------------------------- API 工厂（注入 fake fetch，不触网）

function fakeFetch(responder) {
  const calls = []
  const fn = async (path, init) => {
    calls.push({ path, method: init && init.method, headers: init && init.headers, body: init && init.body })
    return responder(path, init, calls.length)
  }
  fn.calls = calls
  return fn
}
const jsonRes = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body })

test('createCleanupApi：五个方法都走冻结契约的 /archived-sessions/cleanup/* 路径，扫描请求体恒为 {}', async () => {
  const f = fakeFetch((path) => jsonRes(200, path === C.CLEANUP_ENDPOINTS.history ? { ok: true, items: [] } : { ok: true, path }))
  const api = C.createCleanupApi(f)
  assert.deepEqual(Object.keys(api).sort(), ['execute', 'history', 'plan', 'reveal', 'scan'])

  assert.deepEqual(await api.scan(), { ok: true, path: C.CLEANUP_ENDPOINTS.scan })
  assert.equal(f.calls[0].method, 'POST')
  assert.equal(f.calls[0].headers['Content-Type'], 'application/json')
  assert.equal(f.calls[0].body, '{}')
  await api.scan(false)
  assert.equal(f.calls[1].body, '{}')
  await api.scan(true)
  assert.equal(f.calls[2].path, '/archived-sessions/cleanup/scan')
  assert.equal(f.calls[2].body, '{}', '冻结契约的扫描请求体只有 {}，不发送未约定的 refresh 字段')
  await api.scan('yes')
  assert.equal(f.calls[3].body, '{}')

  const planBody = { scanId: 'scan-1', cleanup: expectedCleanup }
  assert.deepEqual(await api.plan(planBody), { ok: true, path: C.CLEANUP_ENDPOINTS.plan })
  assert.equal(f.calls[4].method, 'POST')
  assert.equal(f.calls[4].body, JSON.stringify(planBody))
  await api.plan()
  assert.equal(f.calls[5].body, '{}')

  const execBody = { planId: 'plan-1', confirmReview: true }
  await api.execute(execBody)
  assert.equal(f.calls[6].method, 'POST')
  assert.equal(f.calls[6].path, C.CLEANUP_ENDPOINTS.execute)
  assert.equal(f.calls[6].body, JSON.stringify(execBody))
  await api.execute()
  assert.equal(f.calls[7].body, '{}')

  assert.deepEqual(await api.history(), { ok: true, items: [] })
  const h = f.calls[8]
  assert.equal(h.method, 'GET')
  assert.equal(h.path, C.CLEANUP_ENDPOINTS.history)
  assert.equal(h.body, undefined)
  assert.equal(h.headers.Accept, 'application/json')
  await api.reveal(report.path)
  const rv = f.calls[9]
  assert.equal(rv.method, 'POST')
  assert.equal(rv.path, C.CLEANUP_ENDPOINTS.reveal)
  assert.equal(rv.body, JSON.stringify({ path: report.path }))
  assert.equal(f.calls.length, 10)
})

test('createCleanupApi：网络失败、非 2xx、DSM 错误码、非 JSON、畸形成功体都被转成带 code 的 Error', async () => {
  const apiWith = (responder) => C.createCleanupApi(fakeFetch(responder))
  const rejectsWith = async (promise, check) => {
    let caught = null
    try { await promise } catch (e) { caught = e }
    assert.ok(caught instanceof Error, '应当以 Error 拒绝')
    check(caught)
  }
  await rejectsWith(apiWith(() => { throw new TypeError('fetch failed') }).scan(), (e) => { assert.equal(e.code, 'NETWORK'); assert.equal(e.message, 'fetch failed') })
  await rejectsWith(C.createCleanupApi(async () => { throw new Error('') }).history(), (e) => { assert.equal(e.code, 'NETWORK'); assert.equal(e.message, '网络请求失败') })
  await rejectsWith(apiWith(() => jsonRes(409, { ok: false, status: 409, code: 'DSM_CLEANUP_PLAN_EXPIRED', message: '计划过期' })).execute({ planId: 'p' }), (e) => {
    assert.equal(e.code, 'DSM_CLEANUP_PLAN_EXPIRED'); assert.equal(e.status, 409); assert.equal(e.message, '计划过期')
    assert.equal(C.isStaleCleanupError(e), true)
  })
  await rejectsWith(apiWith(() => jsonRes(409, { ok: false, error: 'DSM_CLEANUP_BUSY' })).plan({ scanId: 's' }), (e) => {
    assert.equal(e.code, 'DSM_CLEANUP_BUSY'); assert.equal(e.status, 409); assert.equal(e.message, 'DSM_CLEANUP_BUSY')
    assert.equal(C.isBusyCleanupError(e), true)
    assert.match(C.describeCleanupError(e), /另一个清理任务正在执行/)
  })
  await rejectsWith(apiWith(() => jsonRes(403, { ok: false, code: 'DSM_CLEANUP_REVIEW_REQUIRED', error: '需要确认' })).execute({ planId: 'p' }), (e) => {
    assert.equal(e.code, 'DSM_CLEANUP_REVIEW_REQUIRED'); assert.equal(e.message, '需要确认'); assert.equal(C.isStaleCleanupError(e), false)
  })
  await rejectsWith(apiWith(() => jsonRes(400, { ok: false, error: '参数不对' })).plan({}), (e) => {
    assert.equal(e.code, 'HTTP_400'); assert.equal(e.status, 400); assert.equal(e.message, '参数不对')
  })
  await rejectsWith(apiWith(() => ({ ok: false, status: 409, json: async () => { throw new Error('bad json') } })).plan({}), (e) => {
    assert.equal(e.code, 'HTTP_409'); assert.equal(e.status, 409); assert.equal(e.message, 'HTTP 409')
  })
  await rejectsWith(apiWith(() => jsonRes(200, null)).scan(), (e) => { assert.equal(e.code, 'BAD_RESPONSE'); assert.equal(e.status, 200) })
  await rejectsWith(apiWith(() => jsonRes(200, [])).scan(), (e) => { assert.equal(e.code, 'BAD_RESPONSE'); assert.equal(C.isUncertainCleanupError(e), true) })
  await rejectsWith(apiWith(() => jsonRes(200, 'oops')).history(), (e) => { assert.equal(e.code, 'BAD_RESPONSE') })
  await rejectsWith(apiWith(() => ({ ok: true, status: 200, json: async () => { throw new Error('cut off') } })).scan(), (e) => { assert.equal(e.code, 'BAD_RESPONSE'); assert.equal(e.status, 200) })
  await rejectsWith(apiWith(() => jsonRes(503, { ok: false, error: 'upstream down' })).plan({}), (e) => {
    assert.equal(e.code, 'HTTP_503'); assert.equal(e.status, 503); assert.equal(C.isUncertainCleanupError(e), true)
  })
})

test('createCleanupApi：不传 fetchImpl 时使用全局 fetch，且不把 window/dom 当依赖', async () => {
  const original = globalThis.fetch
  const seen = []
  try {
    globalThis.fetch = async (path, init) => { seen.push([path, init.method]); return jsonRes(200, { ok: true, items: [] }) }
    const api = C.createCleanupApi()
    assert.deepEqual(await api.history(), { ok: true, items: [] })
    assert.deepEqual(seen, [[C.CLEANUP_ENDPOINTS.history, 'GET']])
  } finally {
    if (original === undefined) delete globalThis.fetch
    else globalThis.fetch = original
  }
  assert.equal(/document\.|window\.|localStorage|navigator\./.test(logicSrc), false, '纯逻辑文件不能碰 DOM/全局浏览器对象')
})

test('historyToJSON / historyExportFilename：导出的是当前可见记录的原样 JSON 与本地时间戳文件名', () => {
  const items = C.normalizeHistoryResponse({ ok: true, items: [RAW_RESULT] }).items
  const now = new Date(2026, 11, 21, 9, 8, 7)
  const parsed = JSON.parse(C.historyToJSON(items, now))
  assert.equal(parsed.exportedAt, now.toISOString())
  assert.equal(parsed.count, 1)
  assert.deepEqual(parsed.items, items)
  assert.equal(C.historyExportFilename(now), 'dsh-cleanup-history-20261221-090807.json')
  const empty = JSON.parse(C.historyToJSON(null, now))
  assert.equal(empty.count, 0)
  assert.deepEqual(empty.items, [])
  assert.equal(C.historyToJSON(items, now).includes('\n'), true, '导出为可读的缩进 JSON')
})

// ---------------------------------------------------------------- 静态界面契约（源码在 JSX 中，无 DOM 环境）

test('界面契约：五区导航 + 品牌页头 + 旧存储占用按需展开；新文件不自动请求 storage', () => {
  for (const name of ['CleanupHeader', 'CleanupNav', 'OverviewView', 'OrphanWorkspace', 'TrashWorkspace', 'HistoryView', 'CleanupPlanDialog']) {
    assert.match(ui, new RegExp('export function ' + name + '\\('), name)
  }
  assert.match(ui, /CLEANUP_VIEWS\.map/)
  assert.match(ui, /<nav className='cwc-nav' aria-label='清理中心导航'>/)
  assert.match(ui, /aria-current=\{active \? 'page' : undefined\}/)
  assert.match(ui, /DSH 本地工具/)
  assert.match(ui, /会话清理中心/)
  assert.match(ui, /role='status'/)
  assert.match(ui, /\{headerStatus\(scan, busy, error\)\}/)
  assert.match(ui, /重新扫描/)
  // 默认布局：导航在内容上方横排，不再占用左侧列；窄屏继续横向滚动。
  const baseBody = ui.match(/\.cwc-body\{([^}]*)\}/)
  const baseNav = ui.match(/\.cwc-nav\{([^}]*)\}/)
  const baseNavItem = ui.match(/\.cwc-nav-item\{([^}]*)\}/)
  assert.ok(baseBody && baseNav && baseNavItem)
  assert.match(baseBody[1], /display:flex/)
  assert.match(baseBody[1], /flex-direction:column/)
  assert.equal(baseBody[1].includes('grid-template-columns'), false, '导航不能再占左侧网格列')
  assert.match(baseNav[1], /flex-direction:row/)
  assert.match(baseNav[1], /width:100%/)
  assert.match(baseNav[1], /overflow-x:auto/)
  assert.match(baseNavItem[1], /flex:none/)
  assert.match(baseNavItem[1], /white-space:nowrap/)
  const narrow = ui.slice(ui.indexOf('@media (max-width:760px)'), ui.indexOf('@media (max-width:560px)'))
  assert.match(narrow, /\.cwc-nav\{[^}]*flex-direction:row/)
  assert.match(narrow, /scrollbar-width:none/)
  assert.match(ui, /@media \(prefers-reduced-motion:reduce\)/)
  assert.equal(/storage/i.test(ui), false, '新清理中心组件不得读取存储占用 / storage 接口')
  // 「存储占用」等旧管理工具仍由父组件的 sessions 分支承载（见下方父组件接入断言）。
  // 新 UI 不直接 fetch，一律走注入的 api 工厂。
  assert.equal(/\bfetch\s*\(/.test(ui), false)
  assert.equal(/postJSON|XMLHttpRequest/.test(ui), false)
  assert.match(ui, /调用|api\.scan\(force === true\)/)
})

test('界面契约：总览展示真实 scan 汇总、安全承诺、无主/回收站入口与最近记录，并有加载/失败/空态', () => {
  assert.match(ui, /预计可回收空间/)
  assert.match(ui, /formatBytes\(summary\.candidateBytes\)/)
  assert.match(ui, /summary\.candidateFiles/)
  assert.match(ui, /summary\.safeFiles/)
  assert.match(ui, /summary\.reviewFiles/)
  assert.match(ui, /安全承诺/)
  assert.match(ui, /先扫描、再计划、最后确认/)
  assert.match(ui, /只有未改动文件才能批量选中/)
  assert.match(ui, /受保护文件不可勾选/)
  assert.match(ui, /确认前不会执行/)
  assert.match(ui, /overviewProjectUsage\(scan\)/)
  assert.match(ui, /按项目分布/)
  assert.match(ui, /清理无主文件/)
  assert.match(ui, /查看回收站/)
  assert.match(ui, /管理会话/)
  assert.match(ui, /最近清理/)
  assert.match(ui, /const recent = historyItems\.slice\(0, 3\)/)
  assert.match(ui, /historyLoaded !== false && historyItems\.length === 0/)
  assert.match(ui, /describeCleanupError\(error\)/)
  assert.match(ui, /OverviewSkeleton/)
  assert.match(ui, /scan\.complete !== true/)
  assert.match(ui, /scan\.generatedAt/)
  // 没有假数据兜底：空变量已就绪才显示空态，不会凭空造历史或数字。
  assert.equal(/const mock|mockHistory|demoHistory|placeholderHistory/.test(ui), false)
})

test('界面契约：无主文件工作区有搜索/工作区/风险/类型/排序，按会话分组，只有可勾选行能勾', () => {
  assert.match(ui, /搜索/)
  assert.match(ui, /工作区/)
  assert.match(ui, /风险状态/)
  assert.match(ui, /文件类型/)
  assert.match(ui, /className='cwc-groups'/)
  assert.match(ui, /groups\.map\(\(g\) => \{/)
  assert.match(ui, /g\.files\.map\(\(row\) => \{/)
  assert.match(ui, /className='cwc-group-title'/)
  assert.match(ui, /filterOrphanFiles\(rows,/)
  assert.match(ui, /sortFiles\(/)
  assert.match(ui, /groupFilesBySession\(filtered\)/)
  assert.match(ui, /选择全部未改动/)
  assert.match(ui, /selectSafeIn\(selected, filtered, CLEANUP_FILES_MAX_UI\)|selectSafeIn\(selected, filtered, CLEANUP_MAX_FILES\)|selectSafeIn\(selected, filtered, 500\)/)
  assert.match(ui, /toggleSelection\(selected, row, CLEANUP_MAX_FILES\)/)
  assert.match(ui, /const checked = selected\[key\] === true && selectable/)
  assert.match(ui, /<input type='checkbox' className='cwc-file-check' checked=\{checked\} disabled=\{!selectable\} onChange=\{\(\) => onToggle\(row\)\}/)
  assert.match(ui, /已选 \{sel\.count\} \/ \{CLEANUP_MAX_FILES\}/)
  assert.match(ui, /生成清理计划…/)
  assert.match(ui, /重新扫描/)
  assert.match(ui, /scanId/)
  assert.match(ui, /notice/)
})

test('界面契约：回收站新行有恢复和显式永久删除；执行前必须经过计划预览确认对话框', () => {
  assert.match(ui, /onRestore\(t\.sessionId\)/)
  assert.match(ui, /onPurge\('__all'\)/)
  assert.match(ui, /onPurge\(t\.sessionId\)/)
  assert.match(ui, /永久删除/)
  assert.match(ui, /恢复/)
  assert.match(ui, /不可恢复/)
  assert.match(ui, /canPurge/)
  assert.match(ui, /canRestoreTrash/)
  assert.match(ui, /onRetention/)
  assert.match(ui, /onVerify/)
  assert.match(ui, /trashCheck/)
  assert.match(ui, /mode === 'purge'/)
  assert.match(ui, /removeOrphanLedgerIds|withLedgers/)
})

test('界面契约（计划→执行）：先生成计划、列出会话/文件/合计，确认前不可执行，仅显式 true 才带 confirmReview', () => {
  const planCall = ui.indexOf('api.plan(body)')
  const execCall = ui.indexOf('api.execute(buildExecuteBody(plan, confirmReview))')
  assert.ok(planCall > 0 && execCall > planCall, '必须先生成计划再执行')
  assert.match(ui, /const \[confirmReview, setConfirmReview\] = useState\(false\)/)
  assert.match(ui, /setConfirmReview\(false\)/, '重新生成计划或开始新流程必须清空确认')
  assert.match(ui, /setConfirmReview\(e\.target\.checked\)/)
  assert.match(ui, /const canExecute = plan \? canSendExecute\(plan, confirmReview\) : false/)
  assert.match(ui, /if \(!canSendExecute\(plan, confirmReview\)\) return/)
  assert.match(ui, /disabled=\{!canExecute\}/)
  assert.match(ui, /请先勾选确认/)
  assert.match(ui, /确认并永久清理/)
  assert.match(ui, /plan\.counts\.purgeSessions/)
  assert.match(ui, /plan\.counts\.cleanupFiles/)
  assert.match(ui, /plan\.counts\.cleanupBytes/)
  assert.match(ui, /plan\.actions\.purgeSessionIds/)
  assert.match(ui, /planGroups/)
  assert.match(ui, /被多个会话引用|sharedWith|原因/)
  assert.match(ui, /我已查看上面的文件列表，确认连同有变化、需逐个确认的文件一起永久清理。/)
  // 预览未完成不能提前触发执行；执行中关闭被拦截；重复点击在状态门槛上被挡住。
  assert.match(ui, /if \(phase === 'executing'\) return/)
  assert.match(ui, /disabled=\{phase === 'executing'\}/)
  assert.match(ui, /if \(!plan \|\| busyRef\.current\) return/)
  assert.match(ui, /role='dialog' aria-modal='true'/)
  assert.match(ui, /aria-label='关闭' title=\{phase === 'executing' \? '清理执行中，暂不能关闭' : '关闭'\}/)
  assert.match(ui, /if \(phase === 'planning' \|\| phase === 'load'\) \{ planSeqRef\.current\+\+; busyRef\.current = false \}/)
})

test('界面契约（结果诚实）：区分成功但有问题、历史写入失败、结果未知；不把不确定执行说成未执行', () => {
  assert.match(ui, /resultHeadline\(result\)/)
  assert.match(ui, /StatusBadge/)
  assert.match(ui, /resultHasTrouble\(result\)/)
  assert.match(ui, /const \[historyWarning, setHistoryWarning\] = useState\(null\)/)
  assert.match(ui, /if \(onExecuted\) onExecuted\(res, \{ historyWarning: warning \}\)/)
  assert.match(ui, /清理已执行，但写入清理记录失败/)
  assert.match(ui, /historyWarning \? <div className='cwc-alert cwc-alert-warn' role='alert'>/)
  assert.match(ui, /\{historyWarning\}。上面的结果来自本次执行响应；刷新后若记录缺失，请以此结果为准。/)
  assert.match(ui, /const payload = raw && raw\.result \? raw\.result : raw/)
  assert.match(ui, /Array\.isArray\(payload\.items\)/)
  assert.match(ui, /onExecuted\(null, \{ uncertain: true, error: e \}\)/)
  assert.match(ui, /请求可能已经到达服务端，也可能没有。请不要直接重复提交；先查看清理记录确认本次是否执行，再决定下一步。/)
  assert.match(ui, /执行结果未知/)
  assert.match(ui, /const errUncertain = errWhere === 'execute' && isUncertainCleanupError\(errCode\)/)
  assert.match(ui, /isUncertainCleanupError/)
  assert.match(ui, /isStaleCleanupError/)
  assert.match(ui, /isBusyCleanupError/)
  assert.match(ui, /describeCleanupError/)
  assert.match(ui, /返回计划确认/)
  assert.match(ui, /查看清理记录/)
  // 仅列出计划真实下发的动作与结果实际返回的条目。
  assert.match(ui, /result\.items\.map/)
  assert.match(ui, /result\.sessions\.map/)
  assert.match(ui, /result\.ledgers\.map/)
})

test('界面契约（清理记录）：按服务端顺序显示、可展开、可导出 JSON，有空/错误/加载态且无伪造记录', () => {
  assert.match(ui, /清理记录/)
  assert.match(ui, /export function HistoryView\(\{ items, busy, error, loaded, warning, onReload, api \}\)/)
  assert.match(ui, /const list = Array\.isArray\(items\) \? items : \[\]/)
  assert.match(ui, /list\.map\(\(item, idx\) => \{/)
  assert.equal(/list\.(sort|reverse|splice)\(/.test(ui), false, '历史顺序必须保持服务端给的新到旧')
  assert.match(ui, /aria-expanded=\{open\}/)
  assert.match(ui, /aria-controls=\{bodyId\}/)
  assert.match(ui, /type='button'[^>]*className='cwc-hist-head'|className='cwc-hist-head'/)
  assert.match(ui, /展开查看跳过、失败原因或提示/)
  assert.match(ui, /\{open \? <div className='cwc-hist-body' id=\{bodyId\}><ResultDetails result=\{item\} api=\{api\} \/><\/div> : null\}/)
  assert.match(ui, /导出 JSON/)
  assert.match(ui, /historyToJSON\(list\)/)
  assert.match(ui, /historyExportFilename\(\)/)
  assert.match(ui, /type: 'application\/json'/)
  assert.match(ui, /URL\.createObjectURL\(blob\)/)
  assert.match(ui, /a\.download = name|\.download = historyExportFilename\(\)/)
  assert.match(ui, /URL\.revokeObjectURL\(url\)/)
  assert.match(ui, /loaded !== false && list\.length === 0/)
  assert.match(ui, /const trouble = resultHasTrouble\(item\)/)
  assert.match(ui, /describeCleanupError\(error\)/)
  assert.match(ui, /onReload/)
  assert.match(ui, /warning \? <div className='cwc-alert cwc-alert-warn' role='status'>/)
})

test('父组件接入：新页头即根，旧会话工作台整体迁入 sessions 视图；初始自动扫描与历史，不自动读存储占用', () => {
  assert.match(parent, /import \{ CleanupHeader, CleanupNav, OverviewView, OrphanWorkspace, TrashWorkspace, HistoryView, CleanupPlanDialog, CLEANUP_CSS \} from '\.\/cleanup-center\.jsx'/)
  assert.match(parent, /import \{ createCleanupApi, normalizeScan, normalizeHistoryResponse, resultSummaryText, resultHasTrouble \} from '\.\/cleanup-center-logic\.js'/)
  assert.match(parent, /useMemo\(\(\) => createCleanupApi\(\), \[\]\)/)
  assert.match(parent, /<div className="archv cwc" role="region" aria-label="会话清理中心">/)
  assert.match(parent, /<style>\{CSS\}\{CLEANUP_CSS\}<\/style>/)
  assert.match(parent, /<CleanupHeader/)
  assert.match(parent, /<div className="cwc-body">/)
  assert.match(parent, /<CleanupNav view=\{view\} onChange=\{setView\} trashCount=\{trash\.length\} \/>/)
  const bodyAt = parent.indexOf('<div className="cwc-body">')
  const navAt = parent.indexOf('<CleanupNav', bodyAt)
  const mainAt = parent.indexOf('<div className="cwc-main">', bodyAt)
  assert.ok(bodyAt >= 0 && navAt > bodyAt && mainAt > navAt, '导航必须位于 cwc-main 内容之前')
  assert.match(parent, /\{view === 'overview' && \(/)
  assert.match(parent, /\{view === 'orphans' && \(/)
  assert.match(parent, /\{view === 'history' && \(/)
  assert.match(parent, /\{view === 'trash' && \(/)
  assert.match(parent, /\{view === 'sessions' && \(/)
  assert.match(parent, /<div className="cwc-sessions" aria-label="会话工作台">/)
  // 旧功能仍在 sessions 分支内：三件管理工具、五类筛选、血缘入口、会话卡片操作。
  const start = parent.indexOf("{view === 'sessions' && (")
  assert.ok(start > 0)
  const tail = parent.slice(start)
  for (const marker of ['>存储占用</button>', '>标签管理', '自动归档', '>血缘</div>', '已归档', '已收藏', '空白', 'dsmLoadTrashIds', 'delTarget']) {
    assert.ok(tail.includes(marker), 'sessions 分支应保留旧功能标记 ' + marker)
  }
  // 旧回收站列表与旧物理删除弹窗的触发不再接在新回收站按钮上。
  const legacyTrash = parent.indexOf("{filter === 'trash' && (")
  assert.equal(legacyTrash, -1, '旧 filter=trash 回收站区块应已移除')
  assert.equal(parent.includes("setPurgeTarget("), true, '旧内部实现可保留，但新入口不应调用它')
  const newPurgeCall = parent.indexOf('onPurge={openPurgeFlow}')
  assert.ok(newPurgeCall > 0)
  assert.match(parent, /const openPurgeFlow = \(target\) => \{/)
  assert.match(parent, /setPurgeFlow\(\{ sessionIds:/)
  // 打开时的数据加载：refresh + 扫描(false) + 历史；存储占用只能在用户点击时加载。
  const mountEffect = parent.slice(parent.indexOf('runCleanupScan(false)'), parent.indexOf('runCleanupScan(false)') + 700)
  assert.match(mountEffect, /loadCleanupHistory\(\)/)
  assert.equal(/loadStorage\(\)/.test(mountEffect), false, '自动加载阶段不得调用 loadStorage')
  // 所有调用点只有两类：refresh 时 storageOpen 已为真才刷新已展开的统计；管理工具点击展开时按需加载（且受缓存/脏标记门控）。
  assert.match(parent, /if \(storageOpen\) loadStorage\(\)/)
  assert.match(parent, /onClick=\{\(\) => \{ const next = !storageOpen;[\s\S]*?if \(next\) \{[\s\S]*?if \(\(!storage \|\| storageDirty\.current\) && !storageBusy\) loadStorage\(\) \} \}\}/)
  const callSites = parent.split('\n').filter((l) => /loadStorage\(\)/.test(l) && !/const loadStorage =/.test(l))
  assert.equal(callSites.length, 2, '只应有两个按需 loadStorage 调用点')
})

test('父组件接入：旧版会话偏好与已存筛选里的 trash 视图平滑切到新回收站工作区', () => {
  assert.match(parent, /const initTrashView = initialPrefs\.filter === 'trash'/)
  assert.match(parent, /const \[view, setView\] = useState\(initTrashView \? 'trash' : 'overview'\)/)
  assert.match(parent, /const wantsTrash = shape\.view === 'trash'/)
  assert.match(parent, /if \(wantsTrash\) setView\('trash'\)/)
  assert.match(parent, /setFilter\(wantsTrash \? 'all' : shape\.view\)/)
  assert.equal(parent.includes("{filter === 'trash' && ("), false)
  assert.match(parent, /const initTrashView = initialPrefs\.filter === 'trash'/)
})

test('父组件接入：执行完成或结果未知后都会重新拉取扫描、历史与旧列表；历史失败显示错误而非伪造空列表', () => {
  const fnStart = parent.indexOf('const runCleanupScan = useCallback(')
  const fnEnd = parent.indexOf('const rescanAll = () =>', fnStart)
  assert.ok(fnStart > 0 && fnEnd > fnStart)
  const loaders = parent.slice(fnStart, fnEnd)
  assert.match(loaders, /cleanupApi\.scan\(refreshFlag === true\)/)
  assert.match(loaders, /normalizeScan\(raw\)/)
  assert.match(loaders, /setCleanupScan\(scan\)/)
  assert.match(loaders, /setCleanupError\(e\)/)
  assert.match(loaders, /seq !== cleanupSeqRef\.current/)
  assert.match(loaders, /cleanupApi\.history\(\)/)
  assert.match(loaders, /normalizeHistoryResponse\(raw\)/)
  assert.match(loaders, /res\.invalid \|\| res\.ok === false/)
  assert.match(loaders, /setCleanupHistory\(Array\.isArray\(res\.items\) \? res\.items : \[\]\)/)
  assert.match(loaders, /setHistoryWarning\(res\.warning \|\| null\)/)
  assert.match(loaders, /setHistoryError\(e\)/)
  assert.ok(loaders.indexOf('setCleanupHistory(') < loaders.indexOf('setHistoryError(e)'), '拒绝时不能清空成假空列表')

  const done = parent.slice(parent.indexOf('const handleCleanupDone = (result, info) =>'), parent.indexOf('const openPurgeFlow = (target) =>'))
  assert.match(done, /执行结果未知/)
  assert.match(done, /if \(result === null \|\| result === undefined\)/)
  assert.match(done, /resultSummaryText\(result\)/)
  assert.match(done, /const trouble = resultHasTrouble\(result\)/)
  assert.match(done, /showToast\(resultSummaryText\(result\), trouble \? 'err' : 'ok'\)/)
  assert.match(done, /refresh\(\)/)
  assert.match(done, /runCleanupScan\(true\)/)
  assert.match(done, /loadCleanupHistory\(\)/)
  assert.match(done, /dsmMarkPurged\(/)
  assert.match(done, /dsmLoadTrashIds\(\)/)
  // 新删除弹窗由 purgeFlow 驱动，接收统一的结果回调。
  const dialog = parent.slice(parent.indexOf('{purgeFlow && ('))
  assert.match(dialog, /<CleanupPlanDialog\s+mode="purge"/)
  assert.match(dialog, /api=\{cleanupApi\}/)
  assert.match(dialog, /onExecuted=\{handleCleanupDone\}/)
  assert.match(dialog, /onRescan=\{rescanAll\}/)
  assert.match(dialog, /onOpenHistory=\{\(\) => \{ setPurgeFlow\(null\); setView\('history'\) \}\}/)
})

test('全客户端 JSX 可用 esbuild 打包（仅外置 React 运行时）', () => {
  const result = buildSync({
    entryPoints: [join(root, 'src/client/index.jsx')],
    bundle: true, write: false, format: 'esm', platform: 'browser', jsx: 'automatic', loader: { '.jsx': 'jsx' },
    external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'scheduler'],
    logLevel: 'silent',
  })
  assert.equal(result.errors.length, 0)
  assert.ok(result.outputFiles[0].text.length > 100000)
})

// ---------------------------------------------------------------- 挂载交互（jsdom + React）

test('陈旧错误恢复：按钮说明是刷新数据并重新扫描，父级同时刷新会话、回收站、扫描与历史', () => {
  const rescan = parent.slice(parent.indexOf('const rescanAll = () =>'), parent.indexOf('const handleCleanupDone = (result, info) =>'))
  assert.ok(rescan.length > 0)
  for (const call of ['refresh()', 'dsmLoadTrashIds()', 'runCleanupScan(true)', 'loadCleanupHistory()']) {
    assert.ok(rescan.includes(call), 'rescanAll 应调用 ' + call)
  }
  assert.ok(rescan.indexOf('refresh()') < rescan.indexOf('runCleanupScan(true)'), '先刷新旧列表，再扫描清理清单')
  assert.match(ui, /刷新数据并重新扫描<\/button>/)
  assert.match(ui, /if \(onRescan\) onRescan\(\); close\(\)/)
  // 对话框身份只由打开时捕获的扫描号决定，不跟随父级 scan 对象变化。
  assert.match(ui, /key=\{dialogReq\.scanId\}/)
  assert.equal(/key=\{[^}]*scan\.scanId/.test(ui.slice(ui.indexOf('<CleanupPlanDialog'))), false)
  // 可访问性关键实现：Tab 循环、标题可聚焦、背景 inert、结果区播报。
  assert.match(ui, /e\.key !== 'Tab'/)
  assert.match(ui, /prevFocusRef\.current = document\.activeElement/)
  assert.match(ui, /sib\.setAttribute\('inert', ''\)/)
  assert.match(ui, /ref=\{headingRef\} tabIndex=\{-1\}/)
  assert.match(ui, /role='status' aria-live='polite' className=\{'cwc-result-hero /)
})

let domRuntimePromise = null

function getDomRuntime() {
  if (!domRuntimePromise) {
    domRuntimePromise = (async () => {
      const { JSDOM } = await import('jsdom')
      const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' })
      const win = dom.window
      const values = {
        window: win, document: win.document, navigator: win.navigator,
        HTMLElement: win.HTMLElement, HTMLInputElement: win.HTMLInputElement, HTMLButtonElement: win.HTMLButtonElement,
        Node: win.Node, Event: win.Event, KeyboardEvent: win.KeyboardEvent, MouseEvent: win.MouseEvent,
        requestAnimationFrame: win.requestAnimationFrame.bind(win), cancelAnimationFrame: win.cancelAnimationFrame.bind(win),
      }
      for (const [key, value] of Object.entries(values)) {
        try { Object.defineProperty(globalThis, key, { value, configurable: true, writable: true }) } catch (e) { if (key !== 'navigator') throw e }
      }
      globalThis.IS_REACT_ACT_ENVIRONMENT = true
      const req = createRequire(import.meta.url)
      const built = buildSync({
        entryPoints: [join(root, 'src/client/cleanup-center.jsx')], bundle: true, write: false, format: 'cjs', platform: 'node',
        jsx: 'automatic', loader: { '.jsx': 'jsx' },
        external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'scheduler'], logLevel: 'silent',
      })
      if (built.errors.length) throw new Error('cleanup-center.jsx 打包失败：' + built.errors.map((e) => e.text).join('; '))
      const mod = { exports: {} }
      new Function('require', 'module', 'exports', built.outputFiles[0].text)(req, mod, mod.exports)
      const React = req('react')
      const client = req('react-dom/client')
      return { dom, win, document: win.document, act: React.act, React, client, ui: mod.exports }
    })().catch((e) => { domRuntimePromise = null; throw e })
  }
  return domRuntimePromise
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function settle(rt, fn) {
  await rt.act(async () => { if (fn) fn(); await sleep(20) })
}
function byButton(el, text) {
  return Array.from(el.querySelectorAll('button')).find((b) => (b.textContent || '').replace(/\s+/g, ' ').trim().includes(text))
}

function orphanOnlyResultRaw() {
  return {
    ok: true, id: 'run-orphan', at: '2026-12-21T04:05:00.000Z', durationMs: 520, status: 'completed',
    counts: { purgeSessions: 0, cleanedFiles: 1, skippedFiles: 0, failedFiles: 0, freedBytes: 200, removedLedgers: 0, failedLedgers: 0 },
    sessions: [{ sessionId: 'orphan-1', title: '无主甲', status: 'orphan' }],
    items: [{ sessionId: 'orphan-1', path: report.path, name: report.name, status: 'removed' }],
    ledgers: [], warnings: [],
  }
}

// 复现父级行为：onExecuted 触发父级重新扫描并把新的 scan 传给仍挂载的 OrphanWorkspace。
// 新扫描里 orphan-1 已消失（scanId 和行数都变了），旧实现会因此重建对话框并自动再次生成计划。
async function mountOrphanFlow(rt, api) {
  const { OrphanWorkspace } = rt.ui
  const rawInitial = makeRaw()
  const initial = C.normalizeScan(rawInitial)
  const rawNext = makeRaw({ scanId: 'scan-2' })
  const nextScan = C.normalizeScan({ ...rawNext, groups: rawNext.groups.filter((g) => g.sessionId !== 'orphan-1') })
  assert.equal(initial.scanId, 'scan-1')
  assert.equal(nextScan.scanId, 'scan-2')
  assert.notEqual(C.orphanRows(nextScan).length, C.orphanRows(initial).length)
  const container = rt.document.createElement('div')
  container.id = 'cwc-dom-test-root'
  rt.document.body.appendChild(container)
  const root = rt.client.createRoot(container)
  const onExecutedCalls = []
  function Harness() {
    const [cur, setCur] = rt.React.useState(initial)
    const handleExecuted = (res, info) => { onExecutedCalls.push({ res, info }); setCur(nextScan) }
    return rt.React.createElement('div', { id: 'cwc-flow-parent' },
      rt.React.createElement('button', { id: 'outside-bg', type: 'button' }, '外部背景按钮'),
      rt.React.createElement(OrphanWorkspace, { scan: cur, busy: false, error: null, onRescan: () => setCur(nextScan), api, onExecuted: handleExecuted, onOpenHistory: () => {} }))
  }
  await settle(rt, () => { root.render(rt.React.createElement(Harness)) })
  return {
    container, root, nextScan, onExecutedCalls,
    async unmount() { await settle(rt, () => { root.unmount() }); container.remove() },
  }
}

// 真实点击：勾选唯一未改动文件 report.md → 生成清理计划 → 等到服务端计划返回。
async function openSafeOrphanPlan(rt, flow) {
  const input = Array.from(flow.container.querySelectorAll('.cwc-files input[type="checkbox"]')).find((el) => (el.getAttribute('aria-label') || '').includes('report.md'))
  assert.ok(input, '应能找到 report.md 的勾选框')
  assert.equal(input.disabled, false)
  assert.equal(input.checked, false)
  await settle(rt, () => input.click())
  assert.equal(input.checked, true)
  const gen = flow.container.querySelector('.cwc-actionbar button.cwc-btn-primary')
  assert.ok(gen && gen.textContent.includes('生成清理计划'))
  assert.equal(gen.disabled, false)
  const outside = flow.container.querySelector('#outside-bg')
  outside.focus()
  assert.equal(rt.document.activeElement, outside, '打开前焦点在背景控件上')
  await settle(rt, () => gen.click())
  const dialog = flow.container.querySelector('[role="dialog"]')
  assert.ok(dialog, '应打开计划确认对话框')
  return { dialog, input, gen, outside }
}

function safeOnlyApi(calls, executeImpl) {
  return {
    scan: async () => { throw new Error('无主文件对话框不应重新扫描') },
    history: async () => ({ ok: true, items: [] }),
    plan: async (body) => {
      calls.plan.push(JSON.parse(JSON.stringify(body)))
      return {
        plan: {
          planId: 'plan-safe-' + calls.plan.length, requiresReview: false, expiresAt: '2099-01-01T00:00:00.000Z',
          actions: { purgeSessionIds: [], removeOrphanLedgerIds: body.removeOrphanLedgerIds || [], cleanup: body.cleanup || [] },
          items: [report],
        },
      }
    },
    execute: async (body) => { calls.execute.push(JSON.parse(JSON.stringify(body))); return executeImpl(body) },
  }
}

test('挂载交互（成功）：无主文件清理完成后父级重扫，对话框不重建、不重复计划；Tab 受困、背景 inert、标题/结果区聚焦与播报', async () => {
  const rt = await getDomRuntime()
  const calls = { plan: [], execute: [] }
  const api = safeOnlyApi(calls, () => ({ result: orphanOnlyResultRaw() }))
  const flow = await mountOrphanFlow(rt, api)
  try {
    const { dialog, outside } = await openSafeOrphanPlan(rt, flow)
    assert.equal(calls.plan.length, 1)
    assert.equal(calls.plan[0].scanId, 'scan-1')
    assert.deepEqual(calls.plan[0].cleanup, [{ sessionId: 'orphan-1', path: report.path, sha256: report.sha256 }])
    assert.equal(calls.execute.length, 0, '生成计划阶段绝不执行')
    const heading = dialog.querySelector('#cwc-plan-title')
    assert.equal(heading.textContent, '确认清理计划')
    assert.equal(dialog.getAttribute('aria-modal'), 'true')
    assert.equal(rt.document.activeElement, heading, '进入确认阶段后焦点移到对话框标题')
    assert.equal(heading.getAttribute('tabindex'), '-1')
    assert.equal(dialog.closest('[inert]'), null, '对话框本身不能被 inert')
    assert.equal(outside.hasAttribute('inert'), true)
    assert.equal(outside.getAttribute('aria-hidden'), 'true')

    const closeBtn = dialog.querySelector('.cwc-dialog-x')
    const execBtn = byButton(dialog, '确认并永久清理')
    assert.ok(closeBtn && execBtn)
    assert.equal(execBtn.disabled, false, '只有未改动文件时不需要额外确认')
    const pressTab = (shift) => settle(rt, () => {
      const ev = new rt.win.KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true })
      rt.document.activeElement.dispatchEvent(ev)
      assert.equal(ev.defaultPrevented, true, 'Tab 应被对话框接管')
    })
    await pressTab(false)
    assert.equal(rt.document.activeElement, closeBtn, 'Tab 从标题到第一个控件')
    await pressTab(true)
    assert.equal(rt.document.activeElement, execBtn, 'Shift+Tab 从第一个控件回绕到最后一个')
    await pressTab(false)
    assert.equal(rt.document.activeElement, closeBtn, 'Tab 从最后一个控件回绕到第一个')

    await settle(rt, () => execBtn.click())
    assert.equal(calls.execute.length, 1)
    assert.deepEqual(calls.execute[0], { planId: 'plan-safe-1' }, '安全文件不附带 confirmReview')
    assert.equal(flow.onExecutedCalls.length, 1)
    const doneCall = flow.onExecutedCalls[0]
    assert.equal(doneCall.res.status, 'completed')
    assert.equal(doneCall.info.historyWarning, null)
    assert.equal(C.resultHasTrouble(doneCall.res), false)

    // 父级已经把 scanId 换成 scan-2，并移除了 orphan-1；同一个对话框实例仍留在原处。
    assert.equal(flow.container.querySelector('[role="dialog"]'), dialog, '父级重扫后不能重建对话框 DOM')
    assert.equal(calls.plan.length, 1, '父级重扫后不能自动重新生成计划')
    assert.equal(calls.execute.length, 1, '不能自动重复执行')
    const doneHeading = dialog.querySelector('#cwc-plan-title')
    assert.equal(doneHeading.textContent, '清理结果')
    assert.equal(rt.document.activeElement, doneHeading, '进入结果阶段后焦点移到结果标题')
    const hero = dialog.querySelector('.cwc-result-hero')
    assert.ok(hero, '应显示本次执行结果')
    assert.equal(hero.getAttribute('role'), 'status')
    assert.equal(hero.getAttribute('aria-live'), 'polite')
    assert.equal(hero.classList.contains('is-ok'), true, '仅含 orphan 标记的完成结果应显示为干净成功')
    assert.equal(dialog.querySelector('.cwc-result-hero.is-warn'), null)
    assert.match(hero.textContent, /清理完成/)
    assert.match(hero.textContent, /已完成/)
    assert.equal(/需要注意|有异常/.test(hero.textContent), false)
    assert.match(dialog.textContent, /无主会话（仅清理文件）/)
    assert.equal(dialog.textContent.includes('残留无主文件'), false)
    assert.equal(outside.hasAttribute('inert'), true, '结果阶段仍锁住背景直到关闭')
    await settle(rt, () => {})
    assert.equal(calls.plan.length, 1)
    assert.equal(calls.execute.length, 1)

    const finishBtn = byButton(dialog, '完成')
    assert.ok(finishBtn)
    await settle(rt, () => finishBtn.click())
    assert.equal(flow.container.querySelector('[role="dialog"]'), null, '只有关闭后才卸载对话框')
    assert.equal(outside.hasAttribute('inert'), false)
    assert.equal(outside.getAttribute('aria-hidden'), null)
    assert.equal(rt.document.activeElement, outside, '关闭后焦点还给打开前的控件')
    assert.equal(calls.plan.length, 1)
  } finally {
    await flow.unmount()
  }
})

test('挂载交互（结果未知）：执行断网后保留同一对话框、不自动重规划或重试；提示先查记录，背景持续 inert 直到关闭', async () => {
  const rt = await getDomRuntime()
  const calls = { plan: [], execute: [] }
  const api = safeOnlyApi(calls, async () => { const err = new Error('network down'); err.code = 'NETWORK'; throw err })
  const flow = await mountOrphanFlow(rt, api)
  try {
    const { dialog, outside } = await openSafeOrphanPlan(rt, flow)
    assert.equal(calls.plan.length, 1)
    const execBtn = byButton(dialog, '确认并永久清理')
    assert.ok(execBtn)
    await settle(rt, () => execBtn.click())
    assert.equal(calls.execute.length, 1)
    assert.equal(flow.onExecutedCalls.length, 1)
    const call = flow.onExecutedCalls[0]
    assert.equal(call.res, null, '不确定结果必须如实告诉父级：没有可信结果')
    assert.equal(call.info.uncertain, true)
    assert.equal(call.info.error.code, 'NETWORK')

    // onExecuted 已触发父级重扫（新 scanId、orphan-1 消失），仍必须是同一个对话框。
    assert.equal(flow.container.querySelector('[role="dialog"]'), dialog)
    assert.equal(calls.plan.length, 1, '不确定结果后绝不能自动重新生成计划')
    assert.equal(calls.execute.length, 1, '不确定结果后绝不能自动重试执行')
    await settle(rt, () => {})
    assert.equal(calls.plan.length, 1)
    assert.equal(calls.execute.length, 1)

    const heading = dialog.querySelector('#cwc-plan-title')
    assert.equal(heading.textContent, '执行结果未知')
    assert.equal(rt.document.activeElement, heading, '错误阶段焦点移到标题')
    const alert = dialog.querySelector('[role="alert"]')
    assert.ok(alert)
    assert.match(alert.textContent, /执行结果未知/)
    assert.ok(alert.textContent.includes(C.describeCleanupError({ code: 'NETWORK' })))
    assert.match(dialog.textContent, /请不要直接重复提交/)
    assert.match(dialog.textContent, /先查看清理记录确认本次是否执行/)
    assert.equal(byButton(dialog, '重试'), undefined, '不确定结果不提供直接重试按钮')
    const closeBtn = byButton(dialog, '关闭')
    assert.ok(closeBtn)
    assert.equal(closeBtn.disabled, false)
    assert.ok(byButton(dialog, '查看清理记录'))
    assert.equal(dialog.querySelector('.cwc-result-hero'), null, '不能把不确定执行渲染成成功结果')
    assert.equal(outside.hasAttribute('inert'), true, '错误阶段仍锁住背景')

    await settle(rt, () => closeBtn.click())
    assert.equal(flow.container.querySelector('[role="dialog"]'), null)
    assert.equal(outside.hasAttribute('inert'), false)
    assert.equal(outside.getAttribute('aria-hidden'), null)
    assert.equal(rt.document.activeElement, outside)
    assert.equal(calls.plan.length, 1)
    assert.equal(calls.execute.length, 1)
  } finally {
    await flow.unmount()
  }
})

test('挂载交互（打开所在文件夹）：按钮不改勾选状态，调 api.reveal(stored path)，并显示成功/失败听见的回执', async () => {
  const rt = await getDomRuntime()
  const calls = []
  let revealImpl = async (path) => ({ ok: true, path, folder: 'D:/work/alpha', selected: true })
  const api = { ...safeOnlyApi({ plan: [], execute: [] }, async () => { throw new Error('unused') }), reveal: (path) => { calls.push(path); return revealImpl(path) } }
  const flow = await mountOrphanFlow(rt, api)
  const findReveal = (path) => Array.from(flow.container.querySelectorAll('button.cwc-reveal-btn')).find((b) => b.getAttribute('aria-label') === '打开所在文件夹：' + path)
  try {
    const btn = findReveal(report.path)
    assert.ok(btn, '每个带路径的文件行都应有打开所在文件夹按钮')
    const checkbox = Array.from(flow.container.querySelectorAll('input[type="checkbox"]')).find((el) => (el.getAttribute('aria-label') || '').includes(report.name))
    assert.equal(checkbox.checked, false)
    await settle(rt, () => btn.click())
    assert.deepEqual(calls, [report.path])
    assert.equal(checkbox.checked, false, '打开文件夹不能顺带勾选文件')
    const toast = flow.container.querySelector('.cwc-reveal-toast')
    assert.ok(toast); assert.equal(toast.getAttribute('role'), 'status'); assert.match(toast.textContent, /已打开所在文件夹.*D:\/work\/alpha/)

    revealImpl = async () => { const e = new Error('folder gone'); e.code = 'DSM_CLEANUP_REVEAL_FOLDER_MISSING'; throw e }
    const other = findReveal(o1app.path)
    assert.ok(other)
    await settle(rt, () => other.click())
    assert.deepEqual(calls, [report.path, o1app.path])
    const alert = flow.container.querySelector('.cwc-reveal-toast')
    assert.ok(alert); assert.equal(alert.getAttribute('role'), 'alert')
    assert.match(alert.textContent, /这个文件所在的文件夹已经不存在/)
    assert.equal(flow.container.querySelector('[role="dialog"]'), null, '核实操作不应打开清理对话框')
    assert.equal(checkbox.checked, false)
  } finally { await flow.unmount() }
})

test('挂载交互（打开所在文件夹）：请求期间禁用并忽略重复点击，完成后恢复', async () => {
  const rt = await getDomRuntime()
  let resolveReveal; let calls = 0
  const api = { ...safeOnlyApi({ plan: [], execute: [] }, async () => { throw new Error('unused') }), reveal: (path) => { calls++; return new Promise((resolve) => { resolveReveal = resolve }) } }
  const flow = await mountOrphanFlow(rt, api)
  try {
    const btn = Array.from(flow.container.querySelectorAll('button.cwc-reveal-btn')).find((b) => b.getAttribute('aria-label') === '打开所在文件夹：' + report.path)
    assert.ok(btn)
    await settle(rt, () => btn.click())
    assert.equal(calls, 1); assert.equal(btn.disabled, true); assert.match(btn.textContent, /打开中/)
    await settle(rt, () => btn.click())
    assert.equal(calls, 1, '打开中不能重复发起请求')
    await settle(rt, () => { resolveReveal({ ok: true, path: report.path, folder: 'D:/work/alpha', selected: true }) })
    assert.equal(btn.disabled, false); assert.match(btn.textContent, /打开所在文件夹/)
    assert.equal(flow.container.querySelector('.cwc-reveal-toast').getAttribute('role'), 'status')
  } finally { await flow.unmount() }
})

test('挂载交互（打开所在文件夹）：清理记录展开文件后也能调用 reveal，并带 api 透传', async () => {
  const rt = await getDomRuntime()
  const calls = []
  const api = { reveal: async (path) => { calls.push(path); return { ok: true, path, folder: 'D:/work/alpha', selected: false } } }
  const container = rt.document.createElement('div'); rt.document.body.appendChild(container)
  const root = rt.client.createRoot(container)
  try {
    await settle(rt, () => root.render(rt.React.createElement(rt.ui.HistoryView, { items: [orphanOnlyResultRaw()], busy: false, error: null, loaded: true, warning: null, onReload: () => {}, api })))
    const head = container.querySelector('.cwc-hist-head')
    assert.ok(head)
    await settle(rt, () => head.click())
    const btn = Array.from(container.querySelectorAll('button.cwc-reveal-btn')).find((b) => b.getAttribute('aria-label') === '打开所在文件夹：' + report.path)
    assert.ok(btn && !btn.disabled, '展开清理记录后应有可用的核实按钮')
    await settle(rt, () => btn.click())
    assert.deepEqual(calls, [report.path])
    assert.equal(container.querySelector('.cwc-reveal-toast').getAttribute('role'), 'status')
  } finally { await settle(rt, () => root.unmount()); container.remove() }
})
