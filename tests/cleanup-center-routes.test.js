// HTTP integration coverage for the v4 cleanup center: scan -> plan -> execute -> history.
// Fixtures are real files/ledgers on disk; only the host persistence services are stubbed.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { Readable } from 'node:stream'
import { createHash } from 'node:crypto'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'

let root, routes, cases, savedEnv
const sha = (s) => createHash('sha256').update(s).digest('hex')
const R1 = 'route-review-1'
const S2 = 'route-stale-2'
const O1 = 'route-orphan-1'
const L1 = 'route-legacy-1'
const SCAN = '/archived-sessions/cleanup/scan'
const PLAN = '/archived-sessions/cleanup/plan'
const EXECUTE = '/archived-sessions/cleanup/execute'
const HISTORY = '/archived-sessions/cleanup/history'
const REVEAL = '/archived-sessions/cleanup/reveal'
const trashIndex = () => join(root, 'trash', 'index.json')
const historyFile = () => join(root, 'state', 'cleanup-history.json')
const rewindDir = () => join(root, 'rewind-snapshots')
const projcacheDir = () => join(root, 'projcache')
const readTrashNow = async () => JSON.parse(await readFile(trashIndex(), 'utf8'))
const readHistoryNow = async () => JSON.parse(await readFile(historyFile(), 'utf8'))
const rowOf = (scan, sid, name) => scan.groups.find((g) => g.sessionId === sid)?.files.find((f) => f.name === name)

async function put(file, text) { await mkdir(dirname(file), { recursive: true }); await writeFile(file, text); return file }
async function blob(sid, name, content) { await put(join(rewindDir(), sid, 'versions', name), content) }
async function checkpoint(sid, name, time, files) {
  const dir = join(rewindDir(), sid, 'checkpoints')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, name), JSON.stringify({
    store: 3, messageId: name, time,
    files: Object.fromEntries(Object.entries(files).map(([p, blob]) => [p, { blob, size: 1, mode: 0o100644 }])),
  }))
}
// A file absent from the first checkpoint and still matching the recorded blob.
async function createdArtifact(sid, cwd, name, content) {
  const file = await put(join(cwd, name), content)
  const blobName = 'blob-' + name.replace(/[^a-zA-Z0-9.-]/g, '-')
  await blob(sid, blobName, content)
  await checkpoint(sid, 'a-' + name + '.json', 100, { [file]: null })
  await checkpoint(sid, 'b-' + name + '.json', 200, { [file]: blobName })
  return file
}
async function projection(sid, { title, cwd }) {
  await put(join(projcacheDir(), sid + '.json'), JSON.stringify({
    version: 7, record: { identity: { formatVersion: 1, cwd }, rows: { title: { ver: 1, seq: 1, val: title } } },
  }))
}

let reviewFile, reviewResult, safeFile, staleResult, orphanFile, orphanResult, legacyFile, firstScan, o1cwd

before(async () => {
  savedEnv = Object.fromEntries([
    'DSH_SESSIONS_MANAGER_TRASH_DIR', 'DSH_SESSIONS_MANAGER_STAR_DIR', 'DSH_SESSIONS_MANAGER_PENDING_DIR',
    'DSH_SESSIONS_MANAGER_REWIND_DIR', 'DSH_SESSIONS_MANAGER_PROJCACHE_DIR', 'DSH_SESSIONS_MANAGER_CLEANUP_HISTORY',
  ].map((k) => [k, process.env[k]]))
  root = await mkdtemp(join(tmpdir(), 'dsd-cleanup-route-'))
  const trashDir = join(root, 'trash')
  process.env.DSH_SESSIONS_MANAGER_TRASH_DIR = trashDir
  process.env.DSH_SESSIONS_MANAGER_STAR_DIR = join(root, 'state')
  process.env.DSH_SESSIONS_MANAGER_PENDING_DIR = join(root, 'pending')
  process.env.DSH_SESSIONS_MANAGER_REWIND_DIR = rewindDir()
  process.env.DSH_SESSIONS_MANAGER_PROJCACHE_DIR = projcacheDir()
  process.env.DSH_SESSIONS_MANAGER_CLEANUP_HISTORY = historyFile()
  await mkdir(trashDir, { recursive: true })
  const [{ apply }, { projectKeyFor, encodeSegmentFor }] = await Promise.all([
    import(`../src/index.js?cleanup-route=${Date.now()}`),
    import('../src/handle-era-paths.js'),
  ])
  routes = new Map()
  cases = new Map()
  async function register(sid, dirName, title, deletedAt) {
    const cwd = join(root, dirName)
    await mkdir(cwd, { recursive: true })
    const sessionDir = join(root, projectKeyFor(cwd), encodeSegmentFor(sid))
    await mkdir(sessionDir, { recursive: true })
    const logPath = join(sessionDir, 'session.v2.jsonl.zstd')
    await writeFile(logPath, 'zstd-frame-placeholder')
    cases.set(sid, { header: { id: sid, cwd, createdAt: 1 }, cwd, sessionDir, logPath, deletedAt, title })
  }
  await register(R1, 'ws-review', 'Route review one', 1700000000101)
  await register(S2, 'ws-stale', 'Route stale two', 1700000000102)
  await register(L1, 'ws-legacy', 'Route legacy one', 1700000000104)

  const reviewCwd = cases.get(R1).cwd
  reviewFile = await put(join(reviewCwd, 'review.txt'), 'review-v2')
  await blob(R1, 'review-old', 'review-v1')
  await checkpoint(R1, 'a.json', 100, { [reviewFile]: null })
  await checkpoint(R1, 'b.json', 200, { [reviewFile]: 'review-old' })

  safeFile = await createdArtifact(S2, cases.get(S2).cwd, 'safe.txt', 'stale-original')
  legacyFile = await createdArtifact(L1, cases.get(L1).cwd, 'legacy.txt', 'legacy-bytes')

  // Orphan: ledger + projection remain, but neither trash nor persistence lists it.
  o1cwd = join(root, 'ws-orphan')
  orphanFile = await createdArtifact(O1, o1cwd, 'orphan-created.txt', 'orphan-bytes')
  await projection(O1, { title: 'Route orphan one', cwd: o1cwd })

  await writeFile(trashIndex(), JSON.stringify({
    schemaVersion: 2, settings: { retentionDays: 0 },
    items: [R1, S2, L1].map((sid) => {
      const k = cases.get(sid)
      return { sessionId: sid, title: k.title, cwd: k.cwd, deletedAt: k.deletedAt }
    }),
    purgedSessionIds: [],
  }))

  const sp = {
    root,
    async list() { return [] },
    async stat(id) { const k = cases.get(id); return k && existsSync(k.sessionDir) ? { header: k.header, revision: 'r1', sizeBytes: 22 } : undefined },
    async open(id) {
      const k = cases.get(id)
      if (!k) throw new Error('missing session ' + id)
      return { header: k.header, inheritedEventCount: 0, async read() { return [] }, async close() {} }
    },
  }
  const domainState = { archivedSessionIds: [] }
  const ctx = {
    workspaceRegistry: { list: () => [], state: domainState, archiveSession: async () => {} },
    sessionPersistence: sp,
    sessionQuery: { readTitleSnapshots: async (ids) => ids.map((id) => ({ status: 'fulfilled', value: { session: { id, cwd: cases.get(id)?.cwd || root, createdAt: 1 }, title: { title: cases.get(id)?.title || id } } })) },
    storageDomain: { get: () => ({ global: { get: () => domainState, set: async (next) => Object.assign(domainState, next) } }) },
    webServer: { register: (route) => { routes.set(route.path, route.handler); return () => {} } },
    get: () => null, effect: (fn) => fn(),
  }
  apply(ctx)
})

after(async () => {
  await rm(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 })
  for (const [k, v] of Object.entries(savedEnv)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
})

async function call(path, body) {
  const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))])
  let status = 200, text = ''
  const res = { writeHead: (value) => { status = value }, end: (value) => { text += value || '' } }
  const handler = routes.get(path)
  assert.equal(typeof handler, 'function', 'route should be registered: ' + path)
  await handler(req, res)
  return { status, body: JSON.parse(text) }
}

test('cleanup scan route reports trash and orphan candidates without changing anything', async () => {
  const beforeIndex = await readFile(trashIndex(), 'utf8')
  const beforeReview = await readFile(reviewFile, 'utf8')
  const beforeOrphan = await readFile(orphanFile, 'utf8')
  const { status, body } = await call(SCAN, {})
  assert.equal(status, 200, JSON.stringify(body))
  assert.equal(body.ok, true)
  assert.equal(typeof body.scanId, 'string'); assert.ok(body.scanId.length > 8)
  assert.equal(Number.isNaN(Date.parse(body.generatedAt)), false)
  assert.equal(typeof body.durationMs, 'number')
  assert.equal(body.available, true)
  assert.equal(body.complete, true)
  assert.deepEqual(body.warnings, [])
  assert.deepEqual(body.summary, {
    sessions: 4, trashSessions: 3, orphanSessions: 1, liveLedgers: 0, ledgers: 4,
    candidateFiles: 4,
    candidateBytes: Buffer.byteLength('review-v2') + Buffer.byteLength('stale-original') + Buffer.byteLength('orphan-bytes') + Buffer.byteLength('legacy-bytes'),
    safeFiles: 3,
    safeBytes: Buffer.byteLength('stale-original') + Buffer.byteLength('orphan-bytes') + Buffer.byteLength('legacy-bytes'),
    reviewFiles: 1, reviewBytes: Buffer.byteLength('review-v2'),
  })
  assert.deepEqual(body.groups.map((g) => g.sessionId).sort(), [L1, O1, R1, S2].sort())
  const reviewGroup = body.groups.find((g) => g.sessionId === R1)
  assert.equal(reviewGroup.status, 'trash')
  assert.equal(reviewGroup.title, 'Route review one')
  assert.equal(reviewGroup.cwd, cases.get(R1).cwd)
  assert.equal(reviewGroup.deletedAt, cases.get(R1).deletedAt)
  assert.equal(reviewGroup.ledgerPresent, true)
  assert.deepEqual(reviewGroup.counts, { safe: 0, review: 1, protected: 0, gone: 0 })
  const review = rowOf(body, R1, 'review.txt')
  assert.equal(review.sessionId, R1)
  assert.equal(review.path, reviewFile)
  assert.equal(review.tier, 'review')
  assert.equal(review.reason, 'changed')
  assert.equal(review.allowed, true)
  assert.equal(review.sizeNow, Buffer.byteLength('review-v2'))
  assert.equal(review.sha256, sha('review-v2'))
  assert.deepEqual(review.sharedWith, [])
  const safe = rowOf(body, S2, 'safe.txt')
  assert.equal(safe.tier, 'safe'); assert.equal(safe.allowed, true); assert.equal(safe.sha256, sha('stale-original'))
  const orphanGroup = body.groups.find((g) => g.sessionId === O1)
  assert.equal(orphanGroup.status, 'orphan')
  assert.equal(orphanGroup.title, 'Route orphan one')
  assert.equal(orphanGroup.cwd, o1cwd)
  assert.equal(orphanGroup.deletedAt, null)
  assert.equal(orphanGroup.ledgerPresent, true)
  const orphan = rowOf(body, O1, 'orphan-created.txt')
  assert.equal(orphan.tier, 'safe'); assert.equal(orphan.allowed, true); assert.equal(orphan.sha256, sha('orphan-bytes'))
  assert.equal(await readFile(trashIndex(), 'utf8'), beforeIndex)
  assert.equal(await readFile(reviewFile, 'utf8'), beforeReview)
  assert.equal(await readFile(orphanFile, 'utf8'), beforeOrphan)
  assert.equal(existsSync(historyFile()), false, 'scan must not write cleanup history')
  firstScan = body
})

test('plan route validates input, flags review rows, and execute needs explicit confirmation', async () => {
  const rejected = async (body, status, code) => {
    const out = await call(PLAN, body)
    assert.equal(out.status, status, JSON.stringify(out.body))
    assert.equal(out.body.ok, false)
    assert.equal(out.body.code, code)
    assert.equal(typeof out.body.error, 'string')
  }
  await rejected({ scanId: firstScan.scanId, cleanup: 'not-an-array' }, 400, 'DSM_CLEANUP_INVALID')
  await rejected({ scanId: firstScan.scanId, purgeSessionIds: [R1, R1] }, 400, 'DSM_CLEANUP_INVALID')
  await rejected({ scanId: firstScan.scanId, cleanup: [{ sessionId: R1, path: reviewFile, sha256: 'abc' }] }, 400, 'DSM_CLEANUP_INVALID')
  await rejected({ scanId: firstScan.scanId, purgeSessionIds: [O1] }, 409, 'DSM_CLEANUP_PLAN_STALE')
  await rejected({ scanId: firstScan.scanId, purgeSessionIds: ['not-a-trash-session'] }, 409, 'DSM_CLEANUP_PLAN_STALE')
  await rejected({ scanId: 'not-a-cached-scan', purgeSessionIds: [R1] }, 409, 'DSM_CLEANUP_SCAN_EXPIRED')
  assert.equal(existsSync(cases.get(R1).logPath), true)
  assert.equal(existsSync(reviewFile), true)
  assert.equal(existsSync(historyFile()), false)

  const row = rowOf(firstScan, R1, 'review.txt')
  const planned = await call(PLAN, {
    scanId: firstScan.scanId, purgeSessionIds: [R1],
    cleanup: [{ sessionId: R1, path: reviewFile, sha256: row.sha256 }],
  })
  assert.equal(planned.status, 200, JSON.stringify(planned.body))
  const plan = planned.body
  assert.equal(plan.ok, true)
  assert.equal(typeof plan.planId, 'string'); assert.ok(plan.planId.length > 8)
  assert.equal(plan.scanId, firstScan.scanId)
  assert.equal(Number.isNaN(Date.parse(plan.createdAt)), false)
  assert.equal(Number.isNaN(Date.parse(plan.expiresAt)), false)
  assert.equal(Date.parse(plan.expiresAt) - Date.parse(plan.createdAt), 10 * 60 * 1000)
  assert.equal(plan.requiresReview, true)
  assert.deepEqual(plan.actions, {
    purgeSessionIds: [R1],
    cleanup: [{ sessionId: R1, path: reviewFile, sha256: row.sha256 }],
    removeOrphanLedgerIds: [],
  })
  assert.deepEqual(plan.counts, {
    purgeSessions: 1, cleanupFiles: 1, cleanupBytes: Buffer.byteLength('review-v2'),
    safeFiles: 0, reviewFiles: 1, removeLedgers: 0,
  })
  assert.equal(plan.items.length, 1)
  assert.equal(plan.items[0].path, reviewFile); assert.equal(plan.items[0].tier, 'review'); assert.equal(plan.items[0].sha256, row.sha256)
  assert.equal(existsSync(cases.get(R1).logPath), true)
  assert.equal(await readFile(reviewFile, 'utf8'), 'review-v2')
  assert.ok((await readTrashNow()).items.some((it) => it.sessionId === R1))
  assert.equal(existsSync(historyFile()), false, 'planning must not write history')

  const missingConfirm = await call(EXECUTE, { planId: plan.planId })
  assert.equal(missingConfirm.status, 409)
  assert.equal(missingConfirm.body.ok, false)
  assert.equal(missingConfirm.body.code, 'DSM_CLEANUP_REVIEW_REQUIRED')
  assert.equal(existsSync(cases.get(R1).logPath), true)
  assert.equal(await readFile(reviewFile, 'utf8'), 'review-v2')
  assert.ok((await readTrashNow()).items.some((it) => it.sessionId === R1))
  assert.equal(existsSync(historyFile()), false)
  const looseConfirm = await call(EXECUTE, { planId: plan.planId, confirmReview: 'true' })
  assert.equal(looseConfirm.status, 409)
  assert.equal(looseConfirm.body.code, 'DSM_CLEANUP_REVIEW_REQUIRED')
  assert.equal(existsSync(cases.get(R1).logPath), true)
  assert.equal(await readFile(reviewFile, 'utf8'), 'review-v2')
  assert.equal(existsSync(historyFile()), false)
  const badExecute = await call(EXECUTE, {})
  assert.equal(badExecute.status, 400); assert.equal(badExecute.body.code, 'DSM_CLEANUP_INVALID')
  const unknownPlan = await call(EXECUTE, { planId: 'not-a-cached-plan' })
  assert.equal(unknownPlan.status, 409); assert.equal(unknownPlan.body.code, 'DSM_CLEANUP_PLAN_EXPIRED')

  const done = await call(EXECUTE, { planId: plan.planId, confirmReview: true })
  assert.equal(done.status, 200, JSON.stringify(done.body))
  assert.equal(done.body.ok, true)
  assert.equal(done.body.historyWarning, undefined)
  const result = done.body.result
  assert.deepEqual(Object.keys(result).sort(), ['at', 'counts', 'durationMs', 'id', 'items', 'ledgers', 'sessions', 'status', 'warnings'].sort())
  assert.equal(result.status, 'completed')
  assert.equal(typeof result.id, 'string'); assert.ok(result.id.length >= 16)
  assert.equal(Number.isNaN(Date.parse(result.at)), false)
  assert.equal(typeof result.durationMs, 'number')
  assert.deepEqual(result.counts, {
    purgeSessions: 1, cleanedFiles: 1, skippedFiles: 0, failedFiles: 0,
    freedBytes: Buffer.byteLength('review-v2'), removedLedgers: 0, failedLedgers: 0,
  })
  assert.deepEqual(result.sessions, [{ sessionId: R1, title: 'Route review one', status: 'purged' }])
  assert.deepEqual(result.items, [{ sessionId: R1, path: reviewFile, name: 'review.txt', status: 'removed' }])
  assert.deepEqual(result.ledgers, [])
  assert.deepEqual(result.warnings, [])
  assert.equal(existsSync(cases.get(R1).logPath), false)
  assert.equal(existsSync(reviewFile), false)
  assert.deepEqual((await readTrashNow()).items.map((it) => it.sessionId), [S2, L1])
  const history = await call(HISTORY)
  assert.equal(history.status, 200)
  assert.deepEqual(history.body, { ok: true, items: [result] })
  assert.deepEqual(await readHistoryNow(), [result])
  const replay = await call(EXECUTE, { planId: plan.planId, confirmReview: true })
  assert.equal(replay.status, 409); assert.equal(replay.body.code, 'DSM_CLEANUP_PLAN_USED')
  assert.deepEqual((await call(HISTORY)).body.items, [result])
  reviewResult = result
})

test('execute rescans at the route boundary and rejects a stale plan with zero side effects', async () => {
  const scanRes = await call(SCAN, {})
  assert.equal(scanRes.status, 200, JSON.stringify(scanRes.body))
  const row = rowOf(scanRes.body, S2, 'safe.txt')
  assert.equal(row.tier, 'safe'); assert.equal(row.allowed, true)
  const planned = await call(PLAN, {
    scanId: scanRes.body.scanId, purgeSessionIds: [S2],
    cleanup: [{ sessionId: S2, path: safeFile, sha256: row.sha256 }],
  })
  assert.equal(planned.status, 200, JSON.stringify(planned.body))
  const plan = planned.body
  assert.equal(plan.requiresReview, false)
  assert.deepEqual(plan.counts, {
    purgeSessions: 1, cleanupFiles: 1, cleanupBytes: Buffer.byteLength('stale-original'),
    safeFiles: 1, reviewFiles: 0, removeLedgers: 0,
  })
  assert.deepEqual(plan.actions.cleanup, [{ sessionId: S2, path: safeFile, sha256: row.sha256 }])
  assert.equal(plan.items.length, 1); assert.equal(plan.items[0].tier, 'safe')

  await writeFile(safeFile, 'changed-after-plan')
  const stale = await call(EXECUTE, { planId: plan.planId })
  assert.equal(stale.status, 409, JSON.stringify(stale.body))
  assert.equal(stale.body.ok, false)
  assert.equal(stale.body.code, 'DSM_CLEANUP_PLAN_STALE')
  assert.equal(typeof stale.body.error, 'string')
  assert.equal(existsSync(cases.get(S2).logPath), true, 'stale plan must not purge the session log')
  assert.equal(await readFile(safeFile, 'utf8'), 'changed-after-plan')
  assert.ok((await readTrashNow()).items.some((it) => it.sessionId === S2))
  assert.deepEqual(await readHistoryNow(), [reviewResult], 'stale plan must not write history')
  assert.equal(existsSync(reviewFile), false)

  // Restoring exactly the planned bytes makes the still-unused plan valid again.
  await writeFile(safeFile, 'stale-original')
  const done = await call(EXECUTE, { planId: plan.planId })
  assert.equal(done.status, 200, JSON.stringify(done.body))
  assert.equal(done.body.ok, true); assert.equal(done.body.historyWarning, undefined)
  const result = done.body.result
  assert.equal(result.status, 'completed')
  assert.deepEqual(result.counts, {
    purgeSessions: 1, cleanedFiles: 1, skippedFiles: 0, failedFiles: 0,
    freedBytes: Buffer.byteLength('stale-original'), removedLedgers: 0, failedLedgers: 0,
  })
  assert.deepEqual(result.sessions, [{ sessionId: S2, title: 'Route stale two', status: 'purged' }])
  assert.deepEqual(result.items, [{ sessionId: S2, path: safeFile, name: 'safe.txt', status: 'removed' }])
  assert.deepEqual(result.ledgers, []); assert.deepEqual(result.warnings, [])
  assert.equal(existsSync(cases.get(S2).logPath), false)
  assert.equal(existsSync(safeFile), false)
  assert.deepEqual((await readTrashNow()).items.map((it) => it.sessionId), [L1])
  assert.deepEqual((await call(HISTORY)).body, { ok: true, items: [result, reviewResult] })
  assert.deepEqual(await readHistoryNow(), [result, reviewResult])
  staleResult = result
})

test('orphan cleanup routes remove only the explicit file and ledger and keep history newest-first', async () => {
  const scan = (await call(SCAN, {})).body
  // A trash purge does not implicitly remove its rewind ledger: once the trash
  // item is gone that ledger is an orphan (with only gone/protected rows, so
  // nothing in it is selectable until a separate explicit ledger removal).
  for (const sid of [R1, S2]) {
    const leftover = scan.groups.find((g) => g.sessionId === sid)
    assert.ok(leftover, 'ledger for purged trash session should surface as orphan evidence')
    assert.equal(leftover.status, 'orphan')
    assert.equal(leftover.ledgerPresent, true)
    assert.equal(leftover.files.some((f) => f.allowed === true), false)
  }
  const group = scan.groups.find((g) => g.sessionId === O1)
  assert.equal(group.status, 'orphan'); assert.equal(group.title, 'Route orphan one'); assert.equal(group.ledgerPresent, true)
  assert.equal(rowOf(scan, O1, 'orphan-created.txt').tier, 'safe')
  const planned = await call(PLAN, {
    scanId: scan.scanId, cleanup: [{ sessionId: O1, path: orphanFile, sha256: sha('orphan-bytes') }],
    removeOrphanLedgerIds: [O1],
  })
  assert.equal(planned.status, 200, JSON.stringify(planned.body))
  const plan = planned.body
  assert.equal(plan.requiresReview, false)
  assert.deepEqual(plan.actions, {
    purgeSessionIds: [],
    cleanup: [{ sessionId: O1, path: orphanFile, sha256: sha('orphan-bytes') }],
    removeOrphanLedgerIds: [O1],
  })
  assert.deepEqual(plan.counts, {
    purgeSessions: 0, cleanupFiles: 1, cleanupBytes: Buffer.byteLength('orphan-bytes'),
    safeFiles: 1, reviewFiles: 0, removeLedgers: 1,
  })
  assert.equal(existsSync(orphanFile), true)
  assert.equal(existsSync(join(rewindDir(), O1)), true)
  assert.equal(existsSync(historyFile()), true)

  const done = await call(EXECUTE, { planId: plan.planId })
  assert.equal(done.status, 200, JSON.stringify(done.body))
  assert.equal(done.body.ok, true); assert.equal(done.body.historyWarning, undefined)
  const result = done.body.result
  assert.equal(result.status, 'completed')
  assert.deepEqual(result.counts, {
    purgeSessions: 0, cleanedFiles: 1, skippedFiles: 0, failedFiles: 0,
    freedBytes: Buffer.byteLength('orphan-bytes'), removedLedgers: 1, failedLedgers: 0,
  })
  assert.deepEqual(result.sessions, [{ sessionId: O1, title: 'Route orphan one', status: 'orphan' }])
  assert.deepEqual(result.items, [{ sessionId: O1, path: orphanFile, name: 'orphan-created.txt', status: 'removed' }])
  assert.deepEqual(result.ledgers, [{ sessionId: O1, status: 'removed' }])
  assert.deepEqual(result.warnings, [])
  assert.equal(existsSync(orphanFile), false)
  assert.equal(existsSync(join(rewindDir(), O1)), false)
  assert.equal(existsSync(o1cwd), true, 'the workspace directory itself must remain')
  assert.equal(existsSync(cases.get(L1).logPath), true)
  assert.equal(existsSync(legacyFile), true)
  const history = await call(HISTORY)
  assert.equal(history.status, 200)
  assert.deepEqual(history.body, { ok: true, items: [result, staleResult, reviewResult] })
  assert.deepEqual(await readHistoryNow(), [result, staleResult, reviewResult])

  const afterScan = (await call(SCAN, {})).body
  assert.equal(afterScan.ok, true); assert.equal(afterScan.complete, true)
  assert.equal(afterScan.groups.some((g) => g.sessionId === O1), false)
  assert.equal(afterScan.summary.orphanSessions, 2); assert.equal(afterScan.summary.ledgers, 3)
  assert.equal(afterScan.summary.trashSessions, 1)
  assert.deepEqual(afterScan.groups.map((g) => g.sessionId).sort(), [L1, R1, S2].sort())
  assert.equal(afterScan.groups.find((g) => g.sessionId === L1).status, 'trash')
  orphanResult = result
})

test('legacy artifact preview and purge routes remain compatible alongside v4 history', async () => {
  const preview = await call('/archived-sessions/trash/artifacts', {})
  assert.equal(preview.status, 200, JSON.stringify(preview.body))
  assert.equal(preview.body.available, true)
  const files = preview.body.sessions.find((s) => s.sessionId === L1)?.files || []
  const row = files.find((f) => f.name === 'legacy.txt')
  assert.ok(row, 'legacy preview should still classify the remaining trashed session')
  assert.equal(row.path, legacyFile); assert.equal(row.tier, 'safe'); assert.equal(row.allowed, true); assert.equal(row.sha256, sha('legacy-bytes'))
  assert.equal(existsSync(cases.get(L1).logPath), true)
  assert.equal(existsSync(legacyFile), true)

  const purged = await call('/archived-sessions/trash/purge', {
    sessionId: L1, cleanup: [{ sessionId: L1, path: legacyFile, sha256: row.sha256 }],
  })
  assert.equal(purged.status, 200, JSON.stringify(purged.body))
  assert.equal(purged.body.purged, true)
  assert.equal(purged.body.artifactCleanup.requested, 1)
  assert.equal(purged.body.artifactCleanup.removed, 1)
  assert.equal(purged.body.artifactCleanup.skipped, 0)
  assert.equal(purged.body.artifactCleanup.failed, 0)
  assert.equal(existsSync(cases.get(L1).logPath), false)
  assert.equal(existsSync(legacyFile), false)
  assert.deepEqual((await readTrashNow()).items, [])
  assert.deepEqual((await call(HISTORY)).body, { ok: true, items: [orphanResult, staleResult, reviewResult] })
  assert.deepEqual(await readHistoryNow(), [orphanResult, staleResult, reviewResult])
  const finalScan = (await call(SCAN, {})).body
  assert.equal(finalScan.ok, true); assert.equal(finalScan.complete, true)
  // The legacy purge also leaves its ledger behind; all remaining ledgers are
  // orphan evidence now, but none of them still references a selectable file.
  assert.deepEqual(finalScan.groups.map((g) => g.sessionId).sort(), [L1, R1, S2].sort())
  assert.ok(finalScan.groups.every((g) => g.status === 'orphan' && g.ledgerPresent === true))
  assert.ok(finalScan.groups.every((g) => g.files.every((f) => f.allowed === false)))
  assert.equal(finalScan.summary.sessions, 3); assert.equal(finalScan.summary.trashSessions, 0); assert.equal(finalScan.summary.orphanSessions, 3)
  assert.equal(finalScan.summary.candidateFiles, 0); assert.equal(finalScan.summary.candidateBytes, 0); assert.equal(finalScan.summary.ledgers, 3)
})

test('reveal route validates input and refuses a path outside every scan/history allowlist without launching Explorer', async () => {
  const invalid = await call(REVEAL, { path: 'relative/not-allowed.txt' })
  assert.equal(invalid.status, 400); assert.equal(invalid.body.ok, false); assert.equal(invalid.body.code, 'DSM_CLEANUP_INVALID')
  const unknown = await call(REVEAL, { path: join(root, 'exists-but-never-listed.txt') })
  assert.equal(unknown.status, 409); assert.equal(unknown.body.ok, false); assert.equal(unknown.body.code, 'DSM_CLEANUP_REVEAL_UNKNOWN')
})
