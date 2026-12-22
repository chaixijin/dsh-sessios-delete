// Unit coverage for the v4 cleanup center (scan / plan / execute / history).
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { EventEmitter } from 'node:events'
import { createCleanupCenter, readProjectionMeta, runLegacyArtifactCleanup, HISTORY_LIMIT } from '../src/cleanup-center.js'
import { verifyCleanupTarget } from '../src/trash-artifacts.js'

const sha = (s) => createHash('sha256').update(s).digest('hex')
const roots = []
after(async () => { for (const r of roots) await rm(r, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }) })

async function put(file, content) { await mkdir(dirname(file), { recursive: true }); await writeFile(file, content); return file }
async function blob(world, sid, name, content) { await put(join(world.root, 'rewind-snapshots', sid, 'versions', name), content) }
async function checkpoint(world, sid, name, time, files) {
  const dir = join(world.root, 'rewind-snapshots', sid, 'checkpoints')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, name), JSON.stringify({ store: 3, messageId: name, time, files: Object.fromEntries(Object.entries(files).map(([p, b]) => [p, { blob: b, size: 1, mode: 0o100644 }])) }))
}
// A file created by a session whose current content still equals the last blob => safe.
async function createdFile(world, sid, cwd, name, content, blobName = 'blob-' + name) {
  const p = await put(join(cwd, name), content)
  await blob(world, sid, blobName, content)
  await checkpoint(world, sid, 'a-' + name + '.json', 100, { [p]: null })
  await checkpoint(world, sid, 'b-' + name + '.json', 200, { [p]: blobName })
  return p
}
// Created by the session, but changed afterwards => review/changed.
async function changedFile(world, sid, cwd, name, current, old, blobName = 'blob-' + name) {
  const p = await put(join(cwd, name), current)
  await blob(world, sid, blobName, old)
  await checkpoint(world, sid, 'a-' + name + '.json', 100, { [p]: null })
  await checkpoint(world, sid, 'b-' + name + '.json', 200, { [p]: blobName })
  return p
}
async function projection(world, sid, { title, cwd }) {
  await put(join(world.projcacheDir, sid + '.json'), JSON.stringify({ version: 7, record: { identity: { formatVersion: 1, cwd }, rows: { title: { ver: 1, seq: 1, val: title } } } }))
}

async function makeWorld() {
  const root = await mkdtemp(join(tmpdir(), 'dsd-cleanup-unit-'))
  roots.push(root)
  const world = {
    root, rewindRoot: join(root, 'rewind-snapshots'), stateDir: join(root, 'state'), projcacheDir: join(root, 'projcache'),
    trash: [], live: new Set(), purgeCalls: [], clock: Date.now(), trashError: null, liveError: null,
  }
  world.center = (overrides = {}) => createCleanupCenter({
    rewindRoot: world.rewindRoot,
    projcacheDir: world.projcacheDir,
    stateDir: world.stateDir,
    historyFile: join(world.stateDir, 'cleanup-history.json'),
    now: () => world.clock,
    readTrash: async () => { if (world.trashError) throw world.trashError; return { items: world.trash.map((x) => ({ ...x })) } },
    listLiveSessionIds: async () => { if (world.liveError) throw world.liveError; return [...world.live] },
    purgeSession: async (sid) => {
      world.purgeCalls.push(sid)
      if (overrides.onPurge) await overrides.onPurge(sid)
      if (!world.trash.some((t) => t.sessionId === sid)) { const e = new Error('trash item missing: ' + sid); e.status = 404; throw e }
      world.trash = world.trash.filter((t) => t.sessionId !== sid)
      return { ok: true, purged: true, cascadedIds: [], cascadeFailures: [] }
    },
    ...overrides.options,
  })
  return world
}

async function rejects(promise, status, code) {
  await assert.rejects(promise, (e) => {
    assert.equal(e.status, status, 'status for ' + code + ' (got ' + e.code + ': ' + e.message + ')')
    assert.equal(e.code, code)
    return true
  })
}
const rowOf = (scan, sid, name) => scan.groups.find((g) => g.sessionId === sid).files.find((f) => f.name === name)
const historyPath = (w) => join(w.stateDir, 'cleanup-history.json')

test('scan is read-only, includes trash and orphan groups, and reads orphan metadata only from the projection cache', async () => {
  const w = await makeWorld()
  const t1cwd = join(w.root, 'ws-t1'); await mkdir(t1cwd, { recursive: true })
  const pre = await put(join(t1cwd, 'pre.txt'), 'pre')
  await blob(w, 't1', 'preblob', 'pre')
  await checkpoint(w, 't1', '00.json', 50, { [pre]: 'preblob' })
  const safe = await createdFile(w, 't1', t1cwd, 'created.txt', 'created-one')
  const review = await changedFile(w, 't1', t1cwd, 'changed.txt', 'new-content', 'old-content')
  w.trash.push({ sessionId: 't1', title: 'Trash One', cwd: t1cwd, deletedAt: 1700000000000 })

  const o1cwd = join(w.root, 'ws-o1'); await mkdir(o1cwd, { recursive: true })
  const o1file = await createdFile(w, 'o1', o1cwd, 'orphan-created.txt', 'orphan-one')
  await projection(w, 'o1', { title: 'Orphan One', cwd: o1cwd })

  // Ledger-only orphan with no projection cache: metadata must NOT be guessed.
  const o2cwd = join(w.root, 'ws-o2'); await mkdir(o2cwd, { recursive: true })
  await createdFile(w, 'o2', o2cwd, 'unknown-created.txt', 'orphan-two')

  const l1cwd = join(w.root, 'ws-l1'); await mkdir(l1cwd, { recursive: true })
  await createdFile(w, 'l1', l1cwd, 'live-created.txt', 'live-file')
  w.live.add('l1')

  const c = w.center()
  const beforeTrash = JSON.stringify(w.trash)
  const scan = await c.scan()
  assert.equal(scan.ok, true)
  assert.equal(typeof scan.scanId, 'string')
  assert.ok(scan.scanId.length > 8)
  assert.equal(Number.isNaN(Date.parse(scan.generatedAt)), false)
  assert.equal(typeof scan.durationMs, 'number')
  assert.equal(scan.available, true)
  assert.equal(scan.complete, true)
  assert.deepEqual(scan.warnings, [])
  assert.deepEqual(Object.keys(scan.summary).sort(), ['candidateBytes', 'candidateFiles', 'ledgers', 'liveLedgers', 'orphanSessions', 'reviewBytes', 'reviewFiles', 'safeBytes', 'safeFiles', 'sessions', 'trashSessions'].sort())
  assert.equal(scan.summary.sessions, 3)
  assert.equal(scan.summary.trashSessions, 1)
  assert.equal(scan.summary.orphanSessions, 2)
  assert.equal(scan.summary.liveLedgers, 1)
  assert.equal(scan.summary.ledgers, 4)
  assert.equal(scan.summary.safeFiles, 2)
  assert.equal(scan.summary.reviewFiles, 1)
  assert.equal(scan.summary.candidateFiles, 3)
  assert.equal(scan.summary.candidateBytes, Buffer.byteLength('created-one') + Buffer.byteLength('new-content') + Buffer.byteLength('orphan-one'))
  assert.equal(scan.summary.reviewBytes, Buffer.byteLength('new-content'))

  const ids = scan.groups.map((g) => g.sessionId).sort()
  assert.deepEqual(ids, ['o1', 'o2', 't1'])
  const t1 = scan.groups.find((g) => g.sessionId === 't1')
  assert.equal(t1.status, 'trash')
  assert.equal(t1.title, 'Trash One')
  assert.equal(t1.cwd, t1cwd)
  assert.equal(t1.deletedAt, 1700000000000)
  assert.equal(t1.ledgerPresent, true)
  assert.deepEqual(t1.counts, { safe: 1, review: 1, protected: 1, gone: 0 })
  const rSafe = rowOf(scan, 't1', 'created.txt')
  assert.equal(rSafe.tier, 'safe'); assert.equal(rSafe.allowed, true); assert.equal(rSafe.sha256, sha('created-one')); assert.equal(rSafe.sharedWith.length, 0)
  assert.equal(rSafe.sizeNow, Buffer.byteLength('created-one'))
  const rReview = rowOf(scan, 't1', 'changed.txt')
  assert.equal(rReview.tier, 'review'); assert.equal(rReview.allowed, true); assert.equal(rReview.reason, 'changed'); assert.equal(rReview.sha256, sha('new-content'))
  const rPre = rowOf(scan, 't1', 'pre.txt')
  assert.equal(rPre.tier, 'protected'); assert.equal(rPre.allowed, false); assert.equal(rPre.reason, 'pre-existing'); assert.equal(rPre.sha256, null)

  const o1 = scan.groups.find((g) => g.sessionId === 'o1')
  assert.equal(o1.status, 'orphan'); assert.equal(o1.title, 'Orphan One'); assert.equal(o1.cwd, o1cwd); assert.equal(o1.deletedAt, null); assert.equal(o1.ledgerPresent, true)
  assert.equal(rowOf(scan, 'o1', 'orphan-created.txt').tier, 'safe'); assert.equal(rowOf(scan, 'o1', 'orphan-created.txt').sha256, sha('orphan-one'))

  const o2 = scan.groups.find((g) => g.sessionId === 'o2')
  assert.equal(o2.status, 'orphan'); assert.equal(o2.title, null); assert.equal(o2.cwd, null); assert.equal(o2.deletedAt, null)
  assert.deepEqual(o2.counts, { safe: 0, review: 0, protected: 1, gone: 0 })
  const rO2 = rowOf(scan, 'o2', 'unknown-created.txt')
  assert.equal(rO2.tier, 'protected'); assert.equal(rO2.reason, 'no-workspace'); assert.equal(rO2.allowed, false); assert.equal(rO2.sha256, null)

  // Nothing was deleted or written by scan.
  for (const p of [safe, review, pre, o1file]) assert.equal(existsSync(p), true)
  assert.equal(JSON.stringify(w.trash), beforeTrash)
  assert.equal(existsSync(w.stateDir), false)
  const again = await c.scan()
  assert.notEqual(again.scanId, scan.scanId)

  // Metadata reader: missing cache and malformed cache are non-fatal, unknown shapes never guess.
  const missing = await readProjectionMeta('no-such-session', { projcacheDir: w.projcacheDir })
  assert.deepEqual(missing, { title: null, cwd: null, warnings: [] })
  await put(join(w.projcacheDir, 'broken.json'), '{not json')
  const broken = await readProjectionMeta('broken', { projcacheDir: w.projcacheDir })
  assert.equal(broken.title, null); assert.equal(broken.cwd, null); assert.equal(broken.warnings.length, 1)
  await put(join(w.projcacheDir, 'flat.json'), JSON.stringify({ title: 'Flat', cwd: '/flat/ws' }))
  assert.deepEqual(await readProjectionMeta('flat', { projcacheDir: w.projcacheDir }), { title: 'Flat', cwd: '/flat/ws', warnings: [] })
  assert.deepEqual(await readProjectionMeta('../escape', { projcacheDir: w.projcacheDir }), { title: null, cwd: null, warnings: [] })
})

test('plan validates input against the cached scan and is read-only', async () => {
  const w = await makeWorld()
  const t1cwd = join(w.root, 'ws-t1'); const t2cwd = join(w.root, 'ws-t2'); await mkdir(t1cwd, { recursive: true }); await mkdir(t2cwd, { recursive: true })
  const t1file = await createdFile(w, 't1', t1cwd, 'safe.txt', 't1-safe')
  w.trash.push({ sessionId: 't1', title: 'Trash One', cwd: t1cwd, deletedAt: 1700000000001 })
  const t2file = await changedFile(w, 't2', t2cwd, 'review.txt', 't2-review-new', 't2-review-old')
  w.trash.push({ sessionId: 't2', title: 'Trash Two', cwd: t2cwd, deletedAt: 1700000000002 })
  const o1cwd = join(w.root, 'ws-o1'); await mkdir(o1cwd, { recursive: true })
  await createdFile(w, 'o1', o1cwd, 'orphan.txt', 'o1-safe')
  await projection(w, 'o1', { title: 'Orphan One', cwd: o1cwd })
  const o2cwd = join(w.root, 'ws-o2'); await mkdir(o2cwd, { recursive: true })
  const o2file = await createdFile(w, 'o2', o2cwd, 'no-workspace.txt', 'o2-safe')
  w.live.add('l1')

  const c = w.center()
  const scan = await c.scan()
  const safe = rowOf(scan, 't1', 'safe.txt')
  const review = rowOf(scan, 't2', 'review.txt')
  const prot = rowOf(scan, 'o2', 'no-workspace.txt')
  const orphan = rowOf(scan, 'o1', 'orphan.txt')
  const clean = (r, over = {}) => ({ sessionId: r.sessionId, path: r.path, sha256: r.sha256, ...over })
  const invalid = async (body) => rejects(c.plan(body), 400, 'DSM_CLEANUP_INVALID')
  const stale = async (body) => rejects(c.plan(body), 409, 'DSM_CLEANUP_PLAN_STALE')

  await invalid(null); await invalid([]); await invalid({}); await invalid({ scanId: 42, purgeSessionIds: ['t1'] })
  await invalid({ scanId: scan.scanId })
  await invalid({ scanId: scan.scanId, purgeSessionIds: [], cleanup: [], removeOrphanLedgerIds: [] })
  await invalid({ scanId: scan.scanId, purgeSessionIds: 't1' })
  await invalid({ scanId: scan.scanId, purgeSessionIds: ['t1', 't1'] })
  await invalid({ scanId: scan.scanId, purgeSessionIds: ['../t1'] })
  await invalid({ scanId: scan.scanId, purgeSessionIds: [42] })
  await invalid({ scanId: scan.scanId, cleanup: 'nope' })
  await invalid({ scanId: scan.scanId, cleanup: [null] })
  await invalid({ scanId: scan.scanId, cleanup: [clean(safe, { sha256: 'abc' })] })
  await invalid({ scanId: scan.scanId, cleanup: [clean(safe, { sha256: undefined })] })
  await invalid({ scanId: scan.scanId, cleanup: [clean(safe, { path: 'relative.txt' })] })
  await invalid({ scanId: scan.scanId, cleanup: [clean(safe, { sessionId: '../x' })] })
  await invalid({ scanId: scan.scanId, cleanup: [clean(safe), clean(safe)] })
  await invalid({ scanId: scan.scanId, cleanup: Array.from({ length: 501 }, (_, i) => clean(safe, { path: join(t1cwd, 'f' + i + '.txt') })) })
  await invalid({ scanId: scan.scanId, removeOrphanLedgerIds: 'o1' })
  await invalid({ scanId: scan.scanId, removeOrphanLedgerIds: ['o1', 'o1'] })
  await invalid({ scanId: scan.scanId, removeOrphanLedgerIds: ['../o1'] })
  await rejects(c.plan({ scanId: 'no-such-scan', purgeSessionIds: ['t1'] }), 409, 'DSM_CLEANUP_SCAN_EXPIRED')

  await stale({ scanId: scan.scanId, purgeSessionIds: ['l1'] })
  await stale({ scanId: scan.scanId, purgeSessionIds: ['unknown'] })
  await stale({ scanId: scan.scanId, purgeSessionIds: ['o1'] })
  await stale({ scanId: scan.scanId, cleanup: [clean(prot, { sha256: 'a'.repeat(64) })] })
  await stale({ scanId: scan.scanId, cleanup: [{ ...clean(safe), sha256: '0'.repeat(64) }] })
  await stale({ scanId: scan.scanId, cleanup: [clean(orphan, { sessionId: 'missing' })] })
  await stale({ scanId: scan.scanId, cleanup: [clean(orphan, { path: join(o1cwd, 'not-in-ledger.txt') })] })
  await stale({ scanId: scan.scanId, removeOrphanLedgerIds: ['t1'] })
  await stale({ scanId: scan.scanId, removeOrphanLedgerIds: ['l1'] })
  await stale({ scanId: scan.scanId, removeOrphanLedgerIds: ['unknown'] })

  // Read-only and nothing consumed by rejected plans.
  assert.deepEqual(w.purgeCalls, [])
  assert.equal(existsSync(t1file), true); assert.equal(existsSync(t2file), true); assert.equal(existsSync(o2file), true)
  assert.equal(w.trash.length, 2); assert.equal(existsSync(historyPath(w)), false)

  const badReview = await c.plan({ scanId: scan.scanId, cleanup: [clean(review, { sha256: review.sha256.toUpperCase() })] })
  assert.equal(badReview.ok, true)
  assert.equal(badReview.requiresReview, true)
  assert.deepEqual(badReview.counts, { purgeSessions: 0, cleanupFiles: 1, cleanupBytes: Buffer.byteLength('t2-review-new'), safeFiles: 0, reviewFiles: 1, removeLedgers: 0 })
  assert.deepEqual(badReview.actions, { purgeSessionIds: [], cleanup: [clean(review)], removeOrphanLedgerIds: [] })
  assert.deepEqual(badReview.items, [review])
  assert.equal(badReview.scanId, scan.scanId)
  assert.equal(badReview.expiresAt, new Date(w.clock + 10 * 60 * 1000).toISOString())
  assert.equal(badReview.createdAt, new Date(w.clock).toISOString())

  const good = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t1'], cleanup: [clean(safe, { sha256: safe.sha256.toUpperCase() })], removeOrphanLedgerIds: ['o1'] })
  assert.equal(good.ok, true)
  assert.equal(good.requiresReview, false)
  assert.notEqual(good.planId, badReview.planId)
  assert.deepEqual(good.actions, { purgeSessionIds: ['t1'], cleanup: [clean(safe)], removeOrphanLedgerIds: ['o1'] })
  assert.deepEqual(good.counts, { purgeSessions: 1, cleanupFiles: 1, cleanupBytes: Buffer.byteLength('t1-safe'), safeFiles: 1, reviewFiles: 0, removeLedgers: 1 })
  assert.equal(good.items.length, 1)
  assert.equal(good.items[0].path, safe.path)
  assert.equal(good.items[0].sha256, safe.sha256)
  assert.equal(good.items[0].tier, 'safe')
  assert.equal(good.items[0].allowed, true)
  assert.deepEqual(w.purgeCalls, [])
  assert.equal(existsSync(t1file), true); assert.equal(existsSync(o1cwd), true)
  assert.equal(existsSync(historyPath(w)), false)
})

test('review plans require explicit confirmation, clean through purge first, and are single-use', async () => {
  const w = await makeWorld()
  const t2cwd = join(w.root, 'ws-t2'); await mkdir(t2cwd, { recursive: true })
  const reviewFile = await changedFile(w, 't2', t2cwd, 'review.txt', 'review-current', 'review-old')
  w.trash.push({ sessionId: 't2', title: 'Trash Two', cwd: t2cwd, deletedAt: 1700000000002 })
  const c = w.center()
  const scan = await c.scan()
  const row = rowOf(scan, 't2', 'review.txt')
  assert.equal(row.tier, 'review'); assert.equal(row.reason, 'changed')
  const plan = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t2'], cleanup: [{ sessionId: 't2', path: row.path, sha256: row.sha256 }] })
  assert.equal(plan.requiresReview, true)
  const pid = plan.planId

  await rejects(c.execute({}), 400, 'DSM_CLEANUP_INVALID')
  await rejects(c.execute({ planId: 5 }), 400, 'DSM_CLEANUP_INVALID')
  await rejects(c.execute({ planId: null }), 400, 'DSM_CLEANUP_INVALID')
  await rejects(c.execute({ planId: 'missing-plan' }), 409, 'DSM_CLEANUP_PLAN_EXPIRED')
  await rejects(c.execute({ planId: pid }), 409, 'DSM_CLEANUP_REVIEW_REQUIRED')
  await rejects(c.execute({ planId: pid, confirmReview: 'true' }), 409, 'DSM_CLEANUP_REVIEW_REQUIRED')
  await rejects(c.execute({ planId: pid, confirmReview: 1 }), 409, 'DSM_CLEANUP_REVIEW_REQUIRED')
  assert.deepEqual(w.purgeCalls, [])
  assert.equal(existsSync(reviewFile), true); assert.equal(w.trash.length, 1); assert.equal(existsSync(historyPath(w)), false)

  const out = await c.execute({ planId: pid, confirmReview: true })
  assert.equal(out.ok, true)
  assert.equal(out.historyWarning, undefined)
  const r = out.result
  assert.deepEqual(Object.keys(r).sort(), ['at', 'counts', 'durationMs', 'id', 'items', 'ledgers', 'sessions', 'status', 'warnings'].sort())
  assert.equal(r.status, 'completed')
  assert.equal(typeof r.id, 'string'); assert.ok(r.id.length >= 16)
  assert.equal(r.at, new Date(w.clock).toISOString())
  assert.equal(typeof r.durationMs, 'number'); assert.equal(Number.isNaN(Date.parse(r.at)), false)
  assert.deepEqual(r.counts, { purgeSessions: 1, cleanedFiles: 1, skippedFiles: 0, failedFiles: 0, freedBytes: Buffer.byteLength('review-current'), removedLedgers: 0, failedLedgers: 0 })
  assert.deepEqual(r.sessions, [{ sessionId: 't2', title: 'Trash Two', status: 'purged' }])
  assert.deepEqual(r.items, [{ sessionId: 't2', path: row.path, name: 'review.txt', status: 'removed' }])
  assert.deepEqual(r.ledgers, [])
  assert.deepEqual(r.warnings, [])
  assert.deepEqual(w.purgeCalls, ['t2'])
  assert.equal(existsSync(reviewFile), false); assert.equal(w.trash.length, 0)

  const hist = await c.history()
  assert.deepEqual(hist, { ok: true, items: [r] })
  const raw = JSON.parse(await readFile(historyPath(w), 'utf8'))
  assert.deepEqual(raw, [r])

  await rejects(c.execute({ planId: pid, confirmReview: true }), 409, 'DSM_CLEANUP_PLAN_USED')
  await rejects(c.execute({ planId: pid }), 409, 'DSM_CLEANUP_PLAN_USED')
  assert.deepEqual(w.purgeCalls, ['t2'])
  assert.equal((await c.history()).items.length, 1)
  // A stale scan id cannot mint a second plan either.
  await rejects(c.plan({ scanId: scan.scanId, purgeSessionIds: ['t2'] }), 409, 'DSM_CLEANUP_PLAN_STALE')
})

test('execute rescans from disk and rejects any stale plan with zero side effects', async () => {
  // --- transient hash mismatch on a later group: no purge or cleanup at all ---
  {
    const w = await makeWorld()
    const t1cwd = join(w.root, 'ws-t1'); const t2cwd = join(w.root, 'ws-t2'); await mkdir(t1cwd, { recursive: true }); await mkdir(t2cwd, { recursive: true })
    const f1 = await createdFile(w, 't1', t1cwd, 'one.txt', 't1-original')
    const f2 = await createdFile(w, 't2', t2cwd, 'two.txt', 't2-original')
    w.trash.push({ sessionId: 't1', title: 'Trash One', cwd: t1cwd, deletedAt: 1700000000011 })
    w.trash.push({ sessionId: 't2', title: 'Trash Two', cwd: t2cwd, deletedAt: 1700000000012 })
    const c = w.center()
    const scan = await c.scan()
    const p1 = rowOf(scan, 't1', 'one.txt'); const p2 = rowOf(scan, 't2', 'two.txt')
    assert.equal(p1.allowed, true); assert.equal(p2.allowed, true)
    const plan = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t1', 't2'], cleanup: [{ sessionId: 't1', path: p1.path, sha256: p1.sha256 }, { sessionId: 't2', path: p2.path, sha256: p2.sha256 }] })
    await writeFile(f2, 't2-tampered')
    await rejects(c.execute({ planId: plan.planId }), 409, 'DSM_CLEANUP_PLAN_STALE')
    assert.deepEqual(w.purgeCalls, [])
    assert.equal(w.trash.length, 2)
    assert.equal(await readFile(f1, 'utf8'), 't1-original')
    assert.equal(await readFile(f2, 'utf8'), 't2-tampered')
    assert.equal(existsSync(historyPath(w)), false)
    // Restore the on-disk evidence; the unconsumed plan may still be executed.
    await writeFile(f2, 't2-original')
    const out = await c.execute({ planId: plan.planId })
    assert.equal(out.result.status, 'completed')
    assert.deepEqual(w.purgeCalls, ['t1', 't2'])
    assert.equal(existsSync(f1), false); assert.equal(existsSync(f2), false)
    assert.equal((await c.history()).items.length, 1)
  }
  // --- tier change with identical bytes: safe plan must fail when it becomes review ---
  {
    const w = await makeWorld()
    const t1cwd = join(w.root, 'ws-t1'); await mkdir(t1cwd, { recursive: true })
    const f1 = await createdFile(w, 't1', t1cwd, 'tier.txt', 'tier-content')
    w.trash.push({ sessionId: 't1', title: 'Trash One', cwd: t1cwd, deletedAt: 1700000000021 })
    const c = w.center()
    const scan = await c.scan(); const row = rowOf(scan, 't1', 'tier.txt')
    const plan = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t1'], cleanup: [{ sessionId: 't1', path: row.path, sha256: row.sha256 }] })
    assert.equal(plan.requiresReview, false)
    const late = join(w.rewindRoot, 't1', 'checkpoints', 'c-late.json')
    await writeFile(late, JSON.stringify({ store: 3, messageId: 'late', time: 300, files: { [f1]: { blob: null, size: 1, mode: 0o100644 } } }))
    const changed = await c.scan(); const changedRow = rowOf(changed, 't1', 'tier.txt')
    assert.equal(changedRow.tier, 'review'); assert.equal(changedRow.reason, 'last-step'); assert.equal(changedRow.sha256, row.sha256)
    await rejects(c.execute({ planId: plan.planId, confirmReview: true }), 409, 'DSM_CLEANUP_PLAN_STALE')
    assert.deepEqual(w.purgeCalls, []); assert.equal(existsSync(f1), true); assert.equal(w.trash.length, 1); assert.equal(existsSync(historyPath(w)), false)
    await rm(late)
    const out = await c.execute({ planId: plan.planId })
    assert.equal(out.result.status, 'completed')
    assert.equal(existsSync(f1), false)
  }
  // --- orphan group: other orphan groups are untouched; live transition makes it stale ---
  {
    const w = await makeWorld()
    const o1cwd = join(w.root, 'ws-o1'); const o2cwd = join(w.root, 'ws-o2'); const o3cwd = join(w.root, 'ws-o3')
    for (const d of [o1cwd, o2cwd, o3cwd]) await mkdir(d, { recursive: true })
    const o1file = await createdFile(w, 'o1', o1cwd, 'one.txt', 'o1-original')
    const o2file = await createdFile(w, 'o2', o2cwd, 'two.txt', 'o2-original')
    const o3file = await createdFile(w, 'o3', o3cwd, 'three.txt', 'o3-original')
    await projection(w, 'o1', { title: 'O1', cwd: o1cwd }); await projection(w, 'o2', { title: 'O2', cwd: o2cwd }); await projection(w, 'o3', { title: 'O3', cwd: o3cwd })
    const c = w.center()
    const scan = await c.scan()
    const r1 = rowOf(scan, 'o1', 'one.txt'); const r2 = rowOf(scan, 'o2', 'two.txt'); const r3 = rowOf(scan, 'o3', 'three.txt')
    const planA = await c.plan({ scanId: scan.scanId, cleanup: [{ sessionId: 'o1', path: r1.path, sha256: r1.sha256 }, { sessionId: 'o2', path: r2.path, sha256: r2.sha256 }], removeOrphanLedgerIds: ['o1', 'o2'] })
    await writeFile(o2file, 'o2-tampered')
    await rejects(c.execute({ planId: planA.planId }), 409, 'DSM_CLEANUP_PLAN_STALE')
    assert.equal(existsSync(o1file), true); assert.equal(existsSync(o1cwd), true)
    assert.equal(await readFile(o2file, 'utf8'), 'o2-tampered')
    assert.equal(existsSync(join(w.rewindRoot, 'o1')), true); assert.equal(existsSync(join(w.rewindRoot, 'o2')), true)
    assert.equal(existsSync(historyPath(w)), false)

    const planB = await c.plan({ scanId: scan.scanId, cleanup: [{ sessionId: 'o3', path: r3.path, sha256: r3.sha256 }] })
    w.live.add('o3')
    await rejects(c.execute({ planId: planB.planId }), 409, 'DSM_CLEANUP_PLAN_STALE')
    assert.equal(existsSync(o3file), true); assert.equal(existsSync(join(w.rewindRoot, 'o3')), true)
    w.live.delete('o3')
    const out = await c.execute({ planId: planB.planId })
    assert.equal(out.result.status, 'completed')
    assert.equal(existsSync(o3file), false); assert.equal(existsSync(join(w.rewindRoot, 'o3')), true)
    assert.equal(existsSync(historyPath(w)), true)
  }
  // --- trash membership changed after planning: stale, nothing purged ---
  {
    const w = await makeWorld()
    w.trash.push({ sessionId: 't9', title: 'Trash Nine', cwd: join(w.root, 'ws-t9'), deletedAt: 1700000000091 })
    const c = w.center()
    const scan = await c.scan()
    const plan = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t9'] })
    w.trash = w.trash.filter((t) => t.sessionId !== 't9')
    await rejects(c.execute({ planId: plan.planId }), 409, 'DSM_CLEANUP_PLAN_STALE')
    assert.deepEqual(w.purgeCalls, [])
    assert.equal(existsSync(historyPath(w)), false)
  }
})

function fakeOpener({ mode = 'spawn', error = new Error('opener failed') } = {}) {
  const calls = []
  const spawn = (command, args, options) => {
    const child = new EventEmitter()
    const record = { command, args, options, child, unrefs: 0 }
    child.unref = () => { record.unrefs++ }
    calls.push(record)
    if (mode === 'throw') throw error
    queueMicrotask(() => { if (mode === 'error') child.emit('error', error); else child.emit('spawn') })
    return child
  }
  spawn.calls = calls
  return spawn
}

test('reveal opens a scanned file in the OS file manager using the stored path and never modifies it', async () => {
  const w = await makeWorld(); const cwd = join(w.root, 'ws-reveal'); await mkdir(cwd, { recursive: true })
  const file = await createdFile(w, 'o1', cwd, 'report.txt', 'hello reveal')
  await projection(w, 'o1', { title: 'Reveal One', cwd })
  const opener = fakeOpener(); const c = w.center({ options: { platform: 'win32', spawnImpl: opener } })
  const scan = await c.scan(); const row = rowOf(scan, 'o1', 'report.txt')
  assert.equal(row.path, file)
  // Windows paths are case-insensitive; the service must still pass the stored spelling to Explorer.
  const out = await c.reveal({ path: process.platform === 'win32' ? row.path.toUpperCase() : row.path })
  assert.deepEqual(out, { ok: true, path: file, folder: cwd, selected: true })
  assert.equal(opener.calls.length, 1)
  assert.equal(opener.calls[0].command, 'explorer.exe')
  assert.deepEqual(opener.calls[0].args, ['/select,', file])
  assert.deepEqual(opener.calls[0].options, { detached: true, stdio: 'ignore', windowsHide: false })
  assert.equal(opener.calls[0].unrefs, 1)
  assert.equal(await readFile(file, 'utf8'), 'hello reveal')
})

test('reveal rejects invalid or unlisted paths before launching anything and expires with the scan', async () => {
  const w = await makeWorld(); const cwd = join(w.root, 'ws-reveal'); await mkdir(cwd, { recursive: true })
  const file = await createdFile(w, 'o1', cwd, 'report.txt', 'hello reveal')
  const opener = fakeOpener(); const c = w.center({ options: { platform: 'win32', spawnImpl: opener, scanTtlMs: 1000 } })
  for (const body of [null, [], {}, { path: '' }, { path: 42 }, { path: 'relative.txt' }, { path: join(w.root, 'bad\0name') }, { path: join(w.root, 'x'.repeat(4097)) }]) {
    await rejects(c.reveal(body), 400, 'DSM_CLEANUP_INVALID')
  }
  await c.scan()
  const unlisted = await put(join(w.root, 'exists-but-not-listed.txt'), 'not in the scan')
  await rejects(c.reveal({ path: unlisted }), 409, 'DSM_CLEANUP_REVEAL_UNKNOWN')
  await rejects(c.reveal({ path: join(cwd, 'never-seen.txt') }), 409, 'DSM_CLEANUP_REVEAL_UNKNOWN')
  assert.equal(opener.calls.length, 0)
  w.clock += 1001
  await rejects(c.reveal({ path: file }), 409, 'DSM_CLEANUP_REVEAL_UNKNOWN')
  assert.equal(opener.calls.length, 0, 'an expired scan can never launch an opener')
})

test('reveal falls back to the containing folder when the file vanished and reports missing folders per platform', async () => {
  const w = await makeWorld(); const cwd = join(w.root, 'ws-reveal'); await mkdir(cwd, { recursive: true })
  const file = await createdFile(w, 'o1', cwd, 'report.txt', 'hello reveal')
  const winOpener = fakeOpener(); const win = w.center({ options: { platform: 'win32', spawnImpl: winOpener } })
  await win.scan()
  await rm(file)
  assert.deepEqual(await win.reveal({ path: file }), { ok: true, path: file, folder: cwd, selected: false })
  assert.equal(winOpener.calls[0].command, 'explorer.exe')
  assert.deepEqual(winOpener.calls[0].args, [cwd])
  await rm(cwd, { recursive: true, force: true })
  await rejects(win.reveal({ path: file }), 409, 'DSM_CLEANUP_REVEAL_FOLDER_MISSING')
  assert.equal(winOpener.calls.length, 1)

  const mac = await makeWorld(); const macCwd = join(mac.root, 'ws-reveal'); await mkdir(macCwd, { recursive: true })
  const macFile = await createdFile(mac, 'o2', macCwd, 'report.txt', 'mac reveal')
  const macOpener = fakeOpener(); const macCenter = mac.center({ options: { platform: 'darwin', spawnImpl: macOpener } })
  await macCenter.scan()
  assert.deepEqual(await macCenter.reveal({ path: macFile }), { ok: true, path: macFile, folder: macCwd, selected: true })
  assert.equal(macOpener.calls[0].command, 'open')
  assert.deepEqual(macOpener.calls[0].args, ['-R', macFile])

  const linux = await makeWorld(); const linuxCwd = join(linux.root, 'ws-reveal'); await mkdir(linuxCwd, { recursive: true })
  const linuxFile = await createdFile(linux, 'o3', linuxCwd, 'report.txt', 'linux reveal')
  const linuxOpener = fakeOpener(); const linuxCenter = linux.center({ options: { platform: 'linux', spawnImpl: linuxOpener } })
  await linuxCenter.scan()
  assert.deepEqual(await linuxCenter.reveal({ path: linuxFile }), { ok: true, path: linuxFile, folder: linuxCwd, selected: false })
  assert.equal(linuxOpener.calls[0].command, 'xdg-open')
  assert.deepEqual(linuxOpener.calls[0].args, [linuxCwd])
})

test('reveal reports opener launch failures honestly without claiming the folder was opened', async () => {
  for (const mode of ['throw', 'error']) {
    const w = await makeWorld(); const cwd = join(w.root, 'ws-reveal'); await mkdir(cwd, { recursive: true })
    const file = await createdFile(w, 'o1', cwd, 'report.txt', 'still here')
    const opener = fakeOpener({ mode }); const c = w.center({ options: { platform: 'win32', spawnImpl: opener } })
    await c.scan()
    await assert.rejects(c.reveal({ path: file }), (e) => {
      assert.equal(e.status, 500); assert.equal(e.code, 'DSM_CLEANUP_REVEAL_FAILED')
      assert.match(e.message, /未能打开系统文件管理器/)
      return true
    })
    assert.equal(opener.calls.length, 1); assert.equal(opener.calls[0].unrefs, 0)
    assert.equal(await readFile(file, 'utf8'), 'still here')
  }
})

test('reveal accepts a path recorded in durable cleanup history after the file was removed, but not once history is gone', async () => {
  const w = await makeWorld(); const cwd = join(w.root, 'ws-reveal'); await mkdir(cwd, { recursive: true })
  const file = await createdFile(w, 'o1', cwd, 'report.txt', 'removed by cleanup')
  await projection(w, 'o1', { title: 'Reveal History', cwd })
  const c = w.center(); const scan = await c.scan(); const row = rowOf(scan, 'o1', 'report.txt')
  const plan = await c.plan({ scanId: scan.scanId, cleanup: [{ sessionId: row.sessionId, path: row.path, sha256: row.sha256 }] })
  const out = await c.execute({ planId: plan.planId })
  assert.equal(out.result.items[0].status, 'removed'); assert.equal(existsSync(file), false)

  const opener = fakeOpener(); const fresh = w.center({ options: { platform: 'win32', spawnImpl: opener } })
  assert.deepEqual(await fresh.reveal({ path: file }), { ok: true, path: file, folder: cwd, selected: false })
  assert.equal(opener.calls[0].command, 'explorer.exe'); assert.deepEqual(opener.calls[0].args, [cwd])
  await rm(historyPath(w))
  const empty = w.center({ options: { platform: 'win32', spawnImpl: opener } })
  await rejects(empty.reveal({ path: file }), 409, 'DSM_CLEANUP_REVEAL_UNKNOWN')
  assert.equal(opener.calls.length, 1)
})


test('orphan cleanup removes only selected files and explicitly requested ledgers, then records history', async () => {
  const w = await makeWorld()
  const t1cwd = join(w.root, 'ws-t1'); await mkdir(t1cwd, { recursive: true })
  const t1file = await createdFile(w, 't1', t1cwd, 'trash-file.txt', 'trash-bytes')
  w.trash.push({ sessionId: 't1', title: 'Trash One', cwd: t1cwd, deletedAt: 1700000000031 })
  const o1cwd = join(w.root, 'ws-o1'); const o2cwd = join(w.root, 'ws-o2'); await mkdir(o1cwd, { recursive: true }); await mkdir(o2cwd, { recursive: true })
  const o1a = await createdFile(w, 'o1', o1cwd, 'a.txt', 'orphan-a')
  const o1b = await createdFile(w, 'o1', o1cwd, 'b.txt', 'orphan-bb')
  const o2c = await createdFile(w, 'o2', o2cwd, 'c.txt', 'orphan-ccc')
  await projection(w, 'o1', { title: 'Orphan One', cwd: o1cwd }); await projection(w, 'o2', { title: 'Orphan Two', cwd: o2cwd })
  const c = w.center()
  const scan = await c.scan()
  const r0 = rowOf(scan, 't1', 'trash-file.txt'); const r1 = rowOf(scan, 'o1', 'a.txt'); const r2 = rowOf(scan, 'o1', 'b.txt')
  const plan = await c.plan({
    scanId: scan.scanId,
    purgeSessionIds: ['t1'],
    cleanup: [r0, r1, r2].map((r) => ({ sessionId: r.sessionId, path: r.path, sha256: r.sha256 })),
    removeOrphanLedgerIds: ['o1'],
  })
  const out = await c.execute({ planId: plan.planId })
  assert.equal(out.ok, true); assert.equal(out.historyWarning, undefined)
  const r = out.result
  assert.equal(r.status, 'completed')
  assert.deepEqual(r.counts, { purgeSessions: 1, cleanedFiles: 3, skippedFiles: 0, failedFiles: 0, freedBytes: Buffer.byteLength('trash-bytes') + Buffer.byteLength('orphan-a') + Buffer.byteLength('orphan-bb'), removedLedgers: 1, failedLedgers: 0 })
  assert.deepEqual(r.sessions, [{ sessionId: 't1', title: 'Trash One', status: 'purged' }, { sessionId: 'o1', title: 'Orphan One', status: 'orphan' }])
  assert.deepEqual(r.items.map((x) => [x.sessionId, x.name, x.status]), [['t1', 'trash-file.txt', 'removed'], ['o1', 'a.txt', 'removed'], ['o1', 'b.txt', 'removed']])
  for (const x of r.items) { assert.equal(x.path, x.sessionId === 't1' ? t1file : (x.name === 'a.txt' ? o1a : o1b)); assert.equal('reason' in x, false); assert.equal('error' in x, false) }
  assert.deepEqual(r.ledgers, [{ sessionId: 'o1', status: 'removed' }])
  assert.deepEqual(r.warnings, [])
  assert.deepEqual(w.purgeCalls, ['t1'])
  assert.equal(existsSync(t1file), false); assert.equal(existsSync(o1a), false); assert.equal(existsSync(o1b), false)
  assert.equal(existsSync(o2c), true); assert.equal(existsSync(o1cwd), true)
  assert.equal(existsSync(join(w.rewindRoot, 'o1')), false)
  assert.equal(existsSync(join(w.rewindRoot, 'o2')), true)
  assert.equal(existsSync(join(w.rewindRoot, 't1')), true)
  assert.equal(w.trash.length, 0)
  assert.deepEqual((await c.history()).items, [r])

  // Explicit ledger removal with no selected files: the group's workspace files stay.
  const scan2 = await c.scan()
  const g2 = scan2.groups.find((g) => g.sessionId === 'o2')
  assert.equal(g2.status, 'orphan'); assert.equal(g2.ledgerPresent, true)
  const plan2 = await c.plan({ scanId: scan2.scanId, removeOrphanLedgerIds: ['o2'] })
  assert.equal(plan2.requiresReview, false)
  assert.deepEqual(plan2.actions, { purgeSessionIds: [], cleanup: [], removeOrphanLedgerIds: ['o2'] })
  assert.deepEqual(plan2.counts, { purgeSessions: 0, cleanupFiles: 0, cleanupBytes: 0, safeFiles: 0, reviewFiles: 0, removeLedgers: 1 })
  assert.deepEqual(plan2.items, [])
  const out2 = await c.execute({ planId: plan2.planId })
  assert.equal(out2.result.status, 'completed')
  assert.deepEqual(out2.result.counts, { purgeSessions: 0, cleanedFiles: 0, skippedFiles: 0, failedFiles: 0, freedBytes: 0, removedLedgers: 1, failedLedgers: 0 })
  assert.deepEqual(out2.result.sessions, [{ sessionId: 'o2', title: 'Orphan Two', status: 'orphan' }])
  assert.deepEqual(out2.result.items, [])
  assert.deepEqual(out2.result.ledgers, [{ sessionId: 'o2', status: 'removed' }])
  assert.equal(existsSync(join(w.rewindRoot, 'o2')), false)
  assert.equal(existsSync(o2c), true)
  assert.equal(w.purgeCalls.length, 1)
  const hist = await c.history()
  assert.deepEqual(hist.items.map((x) => x.id), [out2.result.id, r.id])
  // A fresh service instance reads the same durable history.
  const c2 = w.center()
  assert.deepEqual((await c2.history()).items, hist.items)
  assert.deepEqual(JSON.parse(await readFile(historyPath(w), 'utf8')), hist.items)
})

test('orphan ledger removal refuses junctions and never follows links outside the rewind root', async () => {
  // --- swap the ledger directory for a junction after planning ---
  {
    const w = await makeWorld()
    const o1cwd = join(w.root, 'ws-o1'); await mkdir(o1cwd, { recursive: true })
    const f1 = await createdFile(w, 'o1', o1cwd, 'file.txt', 'orphan-content')
    await projection(w, 'o1', { title: 'O1', cwd: o1cwd })
    const c = w.center()
    const scan = await c.scan(); const row = rowOf(scan, 'o1', 'file.txt')
    const plan = await c.plan({ scanId: scan.scanId, cleanup: [{ sessionId: 'o1', path: row.path, sha256: row.sha256 }], removeOrphanLedgerIds: ['o1'] })
    const ledgerDir = join(w.rewindRoot, 'o1')
    const backup = join(w.root, 'ledger-backup-o1')
    const victimDir = join(w.root, 'outside-victim'); await mkdir(victimDir, { recursive: true })
    const victimFile = join(victimDir, 'precious.txt'); await writeFile(victimFile, 'do-not-touch')
    await rename(ledgerDir, backup)
    const link = ledgerDir
    await symlink(victimDir, link, process.platform === 'win32' ? 'junction' : 'dir')
    try {
      const changed = await c.scan()
      assert.equal(changed.groups.some((g) => g.sessionId === 'o1'), false)
      await assert.rejects(c.execute({ planId: plan.planId }), (e) => { assert.equal(e.status, 409); assert.ok(['DSM_CLEANUP_PLAN_STALE', 'DSM_CLEANUP_INCOMPLETE'].includes(e.code), 'unexpected code ' + e.code); return true })
      assert.equal(existsSync(victimFile), true); assert.equal(await readFile(victimFile, 'utf8'), 'do-not-touch')
      assert.equal(existsSync(f1), true); assert.equal(existsSync(join(backup, 'checkpoints')), true)
      assert.equal(w.purgeCalls.length, 0); assert.equal(existsSync(historyPath(w)), false)
    } finally {
      await unlink(link)
    }
    await rename(backup, ledgerDir)
    // The plan was not consumed by the refusal; once the real ledger is back it executes normally.
    const out = await c.execute({ planId: plan.planId })
    assert.equal(out.result.status, 'completed')
    assert.equal(existsSync(f1), false); assert.equal(existsSync(ledgerDir), false)
    assert.equal(await readFile(victimFile, 'utf8'), 'do-not-touch')
  }
  // --- a junction nested inside the ledger is removed as a link, its outside target stays intact ---
  {
    const w = await makeWorld()
    const o4cwd = join(w.root, 'ws-o4'); await mkdir(o4cwd, { recursive: true })
    const f4 = await createdFile(w, 'o4', o4cwd, 'x.txt', 'x-content')
    await projection(w, 'o4', { title: 'O4', cwd: o4cwd })
    const outsideDir = join(w.root, 'outside-linked-target'); await mkdir(outsideDir, { recursive: true })
    const keep = join(outsideDir, 'keep.txt'); await writeFile(keep, 'keep-me')
    await symlink(outsideDir, join(w.rewindRoot, 'o4', 'linked'), process.platform === 'win32' ? 'junction' : 'dir')
    const c = w.center()
    const scan = await c.scan(); const row = rowOf(scan, 'o4', 'x.txt')
    assert.equal(row.allowed, true)
    const plan = await c.plan({ scanId: scan.scanId, cleanup: [{ sessionId: 'o4', path: row.path, sha256: row.sha256 }], removeOrphanLedgerIds: ['o4'] })
    const out = await c.execute({ planId: plan.planId })
    assert.equal(out.result.status, 'completed')
    assert.deepEqual(out.result.ledgers, [{ sessionId: 'o4', status: 'removed' }])
    assert.equal(existsSync(f4), false); assert.equal(existsSync(join(w.rewindRoot, 'o4')), false)
    assert.equal(existsSync(keep), true); assert.equal(await readFile(keep, 'utf8'), 'keep-me')
  }
})

test('partial failures are reported honestly, files follow a successful purge, and ledger removal failure is kept', async () => {
  // --- one purge fails: its file is skipped and stays on disk ---
  {
    const w = await makeWorld()
    const t1cwd = join(w.root, 'ws-t1'); const t2cwd = join(w.root, 'ws-t2'); await mkdir(t1cwd, { recursive: true }); await mkdir(t2cwd, { recursive: true })
    const f1 = await createdFile(w, 't1', t1cwd, 'one.txt', 't1-content')
    const f2 = await createdFile(w, 't2', t2cwd, 'two.txt', 't2-content')
    w.trash.push({ sessionId: 't1', title: 'Trash One', cwd: t1cwd, deletedAt: 1700000000041 })
    w.trash.push({ sessionId: 't2', title: 'Trash Two', cwd: t2cwd, deletedAt: 1700000000042 })
    const c = w.center({ onPurge: async (sid) => { if (sid === 't2') throw new Error('purge exploded') } })
    const scan = await c.scan()
    const r1 = rowOf(scan, 't1', 'one.txt'); const r2 = rowOf(scan, 't2', 'two.txt')
    const plan = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t1', 't2'], cleanup: [{ sessionId: 't1', path: r1.path, sha256: r1.sha256 }, { sessionId: 't2', path: r2.path, sha256: r2.sha256 }] })
    const out = await c.execute({ planId: plan.planId })
    assert.equal(out.ok, true); assert.equal(out.historyWarning, undefined)
    const r = out.result
    assert.equal(r.status, 'partial')
    assert.deepEqual(r.counts, { purgeSessions: 1, cleanedFiles: 1, skippedFiles: 1, failedFiles: 0, freedBytes: Buffer.byteLength('t1-content'), removedLedgers: 0, failedLedgers: 0 })
    assert.deepEqual(r.sessions, [{ sessionId: 't1', title: 'Trash One', status: 'purged' }, { sessionId: 't2', title: 'Trash Two', status: 'failed', error: 'purge exploded' }])
    assert.deepEqual(r.items, [
      { sessionId: 't1', path: r1.path, name: 'one.txt', status: 'removed' },
      { sessionId: 't2', path: r2.path, name: 'two.txt', status: 'skipped', reason: 'session-not-purged' },
    ])
    assert.deepEqual(r.ledgers, [])
    assert.deepEqual(w.purgeCalls, ['t1', 't2'])
    assert.equal(existsSync(f1), false); assert.equal(await readFile(f2, 'utf8'), 't2-content')
    assert.deepEqual(w.trash.map((t) => t.sessionId), ['t2'])
    assert.deepEqual((await c.history()).items, [r])
  }
  // --- file changes or is replaced by a directory while its session is being purged ---
  {
    const w = await makeWorld()
    const t3cwd = join(w.root, 'ws-t3'); const t4cwd = join(w.root, 'ws-t4'); await mkdir(t3cwd, { recursive: true }); await mkdir(t4cwd, { recursive: true })
    const f3 = await createdFile(w, 't3', t3cwd, 'mutate.txt', 'original-bytes')
    const f4 = await createdFile(w, 't4', t4cwd, 'swapdir.txt', 'will-be-directory')
    w.trash.push({ sessionId: 't3', title: 'Trash Three', cwd: t3cwd, deletedAt: 1700000000043 })
    w.trash.push({ sessionId: 't4', title: 'Trash Four', cwd: t4cwd, deletedAt: 1700000000044 })
    const c = w.center({
      onPurge: async (sid) => {
        if (sid === 't3') await writeFile(f3, 'changed-during-purge')
        if (sid === 't4') { await rm(f4); await mkdir(f4); await writeFile(join(f4, 'inner.txt'), 'inner') }
      },
    })
    const scan = await c.scan()
    const r3 = rowOf(scan, 't3', 'mutate.txt'); const r4 = rowOf(scan, 't4', 'swapdir.txt')
    const plan = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t3', 't4'], cleanup: [{ sessionId: 't3', path: r3.path, sha256: r3.sha256 }, { sessionId: 't4', path: r4.path, sha256: r4.sha256 }] })
    const out = await c.execute({ planId: plan.planId })
    const r = out.result
    assert.equal(r.status, 'partial')
    assert.deepEqual(r.counts, { purgeSessions: 2, cleanedFiles: 0, skippedFiles: 2, failedFiles: 0, freedBytes: 0, removedLedgers: 0, failedLedgers: 0 })
    assert.deepEqual(r.sessions, [{ sessionId: 't3', title: 'Trash Three', status: 'purged' }, { sessionId: 't4', title: 'Trash Four', status: 'purged' }])
    assert.deepEqual(r.items, [
      { sessionId: 't3', path: r3.path, name: 'mutate.txt', status: 'skipped', reason: 'changed' },
      { sessionId: 't4', path: r4.path, name: 'swapdir.txt', status: 'skipped', reason: 'not-regular-file' },
    ])
    assert.equal(await readFile(f3, 'utf8'), 'changed-during-purge')
    assert.equal(existsSync(join(f4, 'inner.txt')), true); assert.equal(await readFile(join(f4, 'inner.txt'), 'utf8'), 'inner')
    assert.equal(w.trash.length, 0)
    assert.deepEqual((await c.history()).items, [r])
  }
  // --- unlink failure blocks that orphan group's ledger; ledger removal failure is counted ---
  {
    const w = await makeWorld()
    const o1cwd = join(w.root, 'ws-o1'); const o2cwd = join(w.root, 'ws-o2'); await mkdir(o1cwd, { recursive: true }); await mkdir(o2cwd, { recursive: true })
    const f1 = await createdFile(w, 'o1', o1cwd, 'locked.txt', 'locked-bytes')
    const f2 = await createdFile(w, 'o1', o1cwd, 'free.txt', 'free-bytes')
    const f3 = await createdFile(w, 'o2', o2cwd, 'x.txt', 'o2-bytes')
    await projection(w, 'o1', { title: 'O1', cwd: o1cwd }); await projection(w, 'o2', { title: 'O2', cwd: o2cwd })
    const c = w.center({
      options: {
        unlinkFile: async (p) => { if (p === f1) { const e = new Error('EACCES: locked file'); e.code = 'EACCES'; throw e } return unlink(p) },
        removeLedgerDir: async () => { const e = new Error('EACCES: ledger locked'); e.code = 'EACCES'; throw e },
      },
    })
    const scan = await c.scan()
    const r1 = rowOf(scan, 'o1', 'locked.txt'); const r2 = rowOf(scan, 'o1', 'free.txt'); const r3 = rowOf(scan, 'o2', 'x.txt')
    const plan = await c.plan({
      scanId: scan.scanId,
      cleanup: [r1, r2, r3].map((r) => ({ sessionId: r.sessionId, path: r.path, sha256: r.sha256 })),
      removeOrphanLedgerIds: ['o1', 'o2'],
    })
    const out = await c.execute({ planId: plan.planId })
    assert.equal(out.ok, true); assert.equal(out.historyWarning, undefined)
    const r = out.result
    assert.equal(r.status, 'partial')
    assert.deepEqual(r.counts, { purgeSessions: 0, cleanedFiles: 2, skippedFiles: 0, failedFiles: 1, freedBytes: Buffer.byteLength('free-bytes') + Buffer.byteLength('o2-bytes'), removedLedgers: 0, failedLedgers: 1 })
    assert.deepEqual(r.sessions, [{ sessionId: 'o1', title: 'O1', status: 'orphan' }, { sessionId: 'o2', title: 'O2', status: 'orphan' }])
    assert.equal(r.items[0].status, 'failed'); assert.equal(r.items[0].reason, 'unlink-failed'); assert.match(r.items[0].error, /locked file/)
    assert.deepEqual(r.items.slice(1).map((x) => [x.sessionId, x.name, x.status]), [['o1', 'free.txt', 'removed'], ['o2', 'x.txt', 'removed']])
    assert.equal(r.ledgers.length, 2)
    assert.equal(r.ledgers[0].sessionId, 'o1'); assert.equal(r.ledgers[0].status, 'skipped'); assert.match(r.ledgers[0].error, /未全部成功/)
    assert.equal(r.ledgers[1].sessionId, 'o2'); assert.equal(r.ledgers[1].status, 'failed'); assert.match(r.ledgers[1].error, /ledger locked/)
    assert.ok(r.warnings.some((x) => x.includes('o1')))
    assert.equal(existsSync(f1), true); assert.equal(existsSync(f2), false); assert.equal(existsSync(f3), false)
    assert.equal(existsSync(join(w.rewindRoot, 'o1')), true); assert.equal(existsSync(join(w.rewindRoot, 'o2')), true)
    assert.deepEqual((await c.history()).items, [r])
    assert.equal(w.purgeCalls.length, 0)
  }
  // --- nothing succeeds at all => failed (not partial) ---
  {
    const w = await makeWorld()
    const t5cwd = join(w.root, 'ws-t5'); await mkdir(t5cwd, { recursive: true })
    const f5 = await createdFile(w, 't5', t5cwd, 'only.txt', 'only-bytes')
    w.trash.push({ sessionId: 't5', title: 'Trash Five', cwd: t5cwd, deletedAt: 1700000000045 })
    const c = w.center({ onPurge: async () => { throw new Error('cannot purge') } })
    const scan = await c.scan(); const r5 = rowOf(scan, 't5', 'only.txt')
    const plan = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t5'], cleanup: [{ sessionId: 't5', path: r5.path, sha256: r5.sha256 }] })
    const out = await c.execute({ planId: plan.planId })
    assert.equal(out.result.status, 'failed')
    assert.deepEqual(out.result.counts, { purgeSessions: 0, cleanedFiles: 0, skippedFiles: 1, failedFiles: 0, freedBytes: 0, removedLedgers: 0, failedLedgers: 0 })
    assert.deepEqual(out.result.sessions, [{ sessionId: 't5', title: 'Trash Five', status: 'failed', error: 'cannot purge' }])
    assert.deepEqual(out.result.items, [{ sessionId: 't5', path: r5.path, name: 'only.txt', status: 'skipped', reason: 'session-not-purged' }])
    assert.equal(existsSync(f5), true); assert.equal(w.trash.length, 1)
    assert.equal((await c.history()).items[0].status, 'failed')
  }
})

test('history is durable, newest-first and bounded to the newest 100 entries', async () => {
  const w = await makeWorld()
  for (let i = 0; i < 105; i++) w.trash.push({ sessionId: 's' + String(i).padStart(3, '0'), title: 'Trash ' + i, deletedAt: 1700000000000 + i })
  const c = w.center()
  const results = []
  for (let i = 0; i < 105; i++) {
    const sid = 's' + String(i).padStart(3, '0')
    const scan = await c.scan()
    if (i === 0) { assert.equal(scan.available, false); assert.equal(scan.complete, true); assert.equal(scan.summary.candidateFiles, 0) }
    const plan = await c.plan({ scanId: scan.scanId, purgeSessionIds: [sid] })
    const out = await c.execute({ planId: plan.planId })
    assert.equal(out.ok, true); assert.equal(out.historyWarning, undefined)
    assert.equal(out.result.status, 'completed'); assert.equal(out.result.counts.purgeSessions, 1)
    assert.deepEqual(out.result.sessions, [{ sessionId: sid, title: 'Trash ' + i, status: 'purged' }])
    results.push(out.result)
  }
  assert.equal(w.trash.length, 0); assert.equal(w.purgeCalls.length, 105)
  const h = await c.history()
  assert.equal(h.ok, true); assert.equal(h.warning, undefined); assert.equal(h.items.length, 100)
  const expected = results.slice(-100).reverse()
  assert.deepEqual(h.items.map((x) => x.id), expected.map((x) => x.id))
  assert.deepEqual(h.items, expected)
  assert.equal(h.items[0].sessions[0].sessionId, 's104'); assert.equal(h.items[99].sessions[0].sessionId, 's005')
  assert.deepEqual(JSON.parse(await readFile(historyPath(w), 'utf8')), h.items)
  const fresh = w.center()
  assert.deepEqual((await fresh.history()).items, h.items)
})

test('history reader bounds an already oversized durable file', async () => {
  const w = await makeWorld()
  await mkdir(w.stateDir, { recursive: true })
  const oversized = Array.from({ length: HISTORY_LIMIT + 3 }, (_, i) => ({ id: 'h' + i, at: i }))
  await writeFile(historyPath(w), JSON.stringify(oversized))
  const h = await w.center().history()
  assert.equal(h.ok, true); assert.equal(h.warning, undefined)
  assert.deepEqual(h.items, oversized.slice(0, HISTORY_LIMIT))
})

test('corrupt history is reported, rebuilt after a successful cleanup, and never hides deletions', async () => {
  const w = await makeWorld()
  const t1cwd = join(w.root, 'ws-t1'); await mkdir(t1cwd, { recursive: true })
  const f1 = await createdFile(w, 't1', t1cwd, 'audit.txt', 'audit-content')
  w.trash.push({ sessionId: 't1', title: 'Trash One', cwd: t1cwd, deletedAt: 1700000000051 })
  await mkdir(w.stateDir, { recursive: true })
  await writeFile(historyPath(w), '{broken')
  const c = w.center()
  const before = await c.history()
  assert.equal(before.ok, true); assert.deepEqual(before.items, []); assert.ok(before.warning); assert.match(before.warning, /损坏/)
  const scan = await c.scan(); const row = rowOf(scan, 't1', 'audit.txt')
  const plan = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t1'], cleanup: [{ sessionId: 't1', path: row.path, sha256: row.sha256 }] })
  const out = await c.execute({ planId: plan.planId })
  assert.equal(out.ok, true); assert.equal(out.result.status, 'completed')
  assert.ok(out.historyWarning); assert.match(out.historyWarning, /重新建立/)
  assert.equal(existsSync(f1), false); assert.equal(w.trash.length, 0); assert.deepEqual(w.purgeCalls, ['t1'])
  assert.equal(out.result.counts.cleanedFiles, 1); assert.equal(out.result.counts.freedBytes, Buffer.byteLength('audit-content'))
  const after = await c.history()
  assert.equal(after.warning, undefined); assert.deepEqual(after.items, [out.result])
  assert.deepEqual(JSON.parse(await readFile(historyPath(w), 'utf8')), [out.result])

  // A non-array document is a format problem, not an empty clean history, and is never surfaced as entries.
  await writeFile(historyPath(w), JSON.stringify({ items: [out.result] }))
  const badShape = await c.history()
  assert.equal(badShape.ok, true); assert.deepEqual(badShape.items, []); assert.ok(badShape.warning); assert.match(badShape.warning, /格式无效/)
  // Valid entries survive alongside junk values.
  await writeFile(historyPath(w), JSON.stringify([null, 5, 'junk', out.result]))
  const mixed = await c.history()
  assert.equal(mixed.warning, undefined); assert.deepEqual(mixed.items, [out.result])
})

test('a history write failure is surfaced but never hides or reverses successful deletions', async () => {
  const w = await makeWorld()
  const t2cwd = join(w.root, 'ws-t2'); await mkdir(t2cwd, { recursive: true })
  const f2 = await createdFile(w, 't2', t2cwd, 'evidence.txt', 'evidence-content')
  w.trash.push({ sessionId: 't2', title: 'Trash Two', cwd: t2cwd, deletedAt: 1700000000052 })
  await mkdir(w.stateDir, { recursive: true })
  // A directory (with a file inside) cannot be atomically replaced by the history temp file.
  await mkdir(historyPath(w), { recursive: true })
  await writeFile(join(historyPath(w), 'keep.txt'), 'keep')
  const c = w.center()
  const before = await c.history()
  assert.equal(before.ok, true); assert.deepEqual(before.items, []); assert.ok(before.warning); assert.match(before.warning, /无法读取/)
  const scan = await c.scan(); const row = rowOf(scan, 't2', 'evidence.txt')
  const plan = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t2'], cleanup: [{ sessionId: 't2', path: row.path, sha256: row.sha256 }] })
  const out = await c.execute({ planId: plan.planId })
  assert.equal(out.ok, true); assert.equal(out.result.status, 'completed')
  assert.ok(out.historyWarning); assert.match(out.historyWarning, /清理历史写入失败/)
  assert.deepEqual(out.result.counts, { purgeSessions: 1, cleanedFiles: 1, skippedFiles: 0, failedFiles: 0, freedBytes: Buffer.byteLength('evidence-content'), removedLedgers: 0, failedLedgers: 0 })
  assert.equal(existsSync(f2), false); assert.equal(w.trash.length, 0); assert.deepEqual(w.purgeCalls, ['t2'])
  assert.equal(existsSync(join(historyPath(w), 'keep.txt')), true)
  // No temp files are left behind by the failed atomic write.
  assert.deepEqual((await readdir(w.stateDir)).filter((n) => n.startsWith('.cleanup-history-')), [])
  // The used plan cannot be replayed to retry the audit write.
  await assert.rejects(c.execute({ planId: plan.planId, confirmReview: true }), (e) => e.code === 'DSM_CLEANUP_PLAN_USED')
  assert.deepEqual(w.purgeCalls, ['t2'])
})

test('scan and plan TTLs are enforced before any effect', async () => {
  const w = await makeWorld()
  const t1cwd = join(w.root, 'ws-t1'); await mkdir(t1cwd, { recursive: true })
  const f1 = await createdFile(w, 't1', t1cwd, 'ttl.txt', 'ttl-bytes')
  w.trash.push({ sessionId: 't1', title: 'Trash One', cwd: t1cwd, deletedAt: 1700000000061 })
  const c = w.center()
  const scan = await c.scan(); const r1 = rowOf(scan, 't1', 'ttl.txt')
  w.clock += 600000
  await rejects(c.plan({ scanId: scan.scanId, purgeSessionIds: ['t1'], cleanup: [{ sessionId: 't1', path: r1.path, sha256: r1.sha256 }] }), 409, 'DSM_CLEANUP_SCAN_EXPIRED')
  assert.equal(existsSync(f1), true); assert.equal(w.trash.length, 1); assert.deepEqual(w.purgeCalls, []); assert.equal(existsSync(historyPath(w)), false)

  const scan2 = await c.scan(); const r2 = rowOf(scan2, 't1', 'ttl.txt')
  const plan = await c.plan({ scanId: scan2.scanId, purgeSessionIds: ['t1'], cleanup: [{ sessionId: 't1', path: r2.path, sha256: r2.sha256 }] })
  assert.equal(Date.parse(plan.expiresAt) - Date.parse(plan.createdAt), 600000)
  w.clock += 599999
  // Not yet expired: a fresh execute would still be accepted. Advance past the boundary instead.
  w.clock += 1
  await rejects(c.execute({ planId: plan.planId }), 409, 'DSM_CLEANUP_PLAN_EXPIRED')
  await rejects(c.execute({ planId: plan.planId, confirmReview: true }), 409, 'DSM_CLEANUP_PLAN_EXPIRED')
  assert.equal(existsSync(f1), true); assert.equal(w.trash.length, 1); assert.deepEqual(w.purgeCalls, []); assert.equal(existsSync(historyPath(w)), false)

  // Time moves on: a new scan and plan work normally.
  const scan3 = await c.scan(); const r3 = rowOf(scan3, 't1', 'ttl.txt')
  const plan3 = await c.plan({ scanId: scan3.scanId, purgeSessionIds: ['t1'], cleanup: [{ sessionId: 't1', path: r3.path, sha256: r3.sha256 }] })
  const out = await c.execute({ planId: plan3.planId })
  assert.equal(out.result.status, 'completed'); assert.equal(existsSync(f1), false)

  // Expiry is checked before the review confirmation requirement.
  const w2 = await makeWorld()
  const t2cwd = join(w2.root, 'ws-t2'); await mkdir(t2cwd, { recursive: true })
  const f2 = await changedFile(w2, 't2', t2cwd, 'review.txt', 'new-bytes', 'old-bytes')
  w2.trash.push({ sessionId: 't2', title: 'Trash Two', cwd: t2cwd, deletedAt: 1700000000062 })
  const c2 = w2.center(); const s2 = await c2.scan()
  assert.equal(rowOf(s2, 't2', 'review.txt').tier, 'review')
  const rp = await c2.plan({ scanId: s2.scanId, purgeSessionIds: ['t2'], cleanup: [{ sessionId: 't2', path: rowOf(s2, 't2', 'review.txt').path, sha256: rowOf(s2, 't2', 'review.txt').sha256 }] })
  assert.equal(rp.requiresReview, true)
  w2.clock += 600000
  await rejects(c2.execute({ planId: rp.planId }), 409, 'DSM_CLEANUP_PLAN_EXPIRED')
  await rejects(c2.execute({ planId: rp.planId, confirmReview: true }), 409, 'DSM_CLEANUP_PLAN_EXPIRED')
  assert.equal(await readFile(f2, 'utf8'), 'new-bytes'); assert.deepEqual(w2.purgeCalls, []); assert.equal(existsSync(historyPath(w2)), false)
})

test('execute refuses to start from an incomplete fresh scan and keeps the plan reusable', async () => {
  // --- an unreadable checkpoint makes the fresh scan incomplete ---
  {
    const w = await makeWorld()
    const t1cwd = join(w.root, 'ws-t1'); await mkdir(t1cwd, { recursive: true })
    const f1 = await createdFile(w, 't1', t1cwd, 'incomplete.txt', 'incomplete-bytes')
    w.trash.push({ sessionId: 't1', title: 'Trash One', cwd: t1cwd, deletedAt: 1700000000063 })
    const c = w.center(); const scan = await c.scan(); const r1 = rowOf(scan, 't1', 'incomplete.txt')
    const plan = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t1'], cleanup: [{ sessionId: 't1', path: r1.path, sha256: r1.sha256 }] })
    const badDir = join(w.rewindRoot, 'o-bad', 'checkpoints'); await mkdir(badDir, { recursive: true })
    const badFile = join(badDir, 'bad.json'); await writeFile(badFile, '{oops')
    try {
      const broken = await c.scan()
      assert.equal(broken.available, true); assert.equal(broken.complete, false)
      assert.ok(broken.warnings.some((x) => x.includes('快照解析失败')))
      await rejects(c.execute({ planId: plan.planId }), 409, 'DSM_CLEANUP_INCOMPLETE')
      assert.equal(existsSync(f1), true); assert.equal(w.trash.length, 1); assert.deepEqual(w.purgeCalls, []); assert.equal(existsSync(historyPath(w)), false)
    } finally { await rm(badFile, { force: true }) }
    // The refusal did not consume the plan; once the ledger is readable again it executes.
    const out = await c.execute({ planId: plan.planId })
    assert.equal(out.result.status, 'completed'); assert.equal(existsSync(f1), false)
  }
  // --- the trash index cannot be read during the fresh scan ---
  {
    const w2 = await makeWorld()
    const t2cwd = join(w2.root, 'ws-t2'); await mkdir(t2cwd, { recursive: true })
    const f2 = await createdFile(w2, 't2', t2cwd, 'trash2.txt', 'trash2-bytes')
    w2.trash.push({ sessionId: 't2', title: 'Trash Two', cwd: t2cwd, deletedAt: 1700000000064 })
    const c2 = w2.center(); const scan = await c2.scan(); const r2 = rowOf(scan, 't2', 'trash2.txt')
    const plan = await c2.plan({ scanId: scan.scanId, purgeSessionIds: ['t2'], cleanup: [{ sessionId: 't2', path: r2.path, sha256: r2.sha256 }] })
    w2.trashError = new Error('trash read failed')
    const broken = await c2.scan()
    assert.equal(broken.complete, false); assert.ok(broken.warnings.some((x) => x.includes('trash read failed')))
    await rejects(c2.execute({ planId: plan.planId }), 409, 'DSM_CLEANUP_INCOMPLETE')
    assert.equal(existsSync(f2), true); assert.equal(w2.trash.length, 1); assert.deepEqual(w2.purgeCalls, []); assert.equal(existsSync(historyPath(w2)), false)
    w2.trashError = null
    const out = await c2.execute({ planId: plan.planId })
    assert.equal(out.result.status, 'completed'); assert.equal(existsSync(f2), false)
  }
})

test('only one cleanup executes at a time and concurrent attempts are refused with BUSY', async () => {
  const w = await makeWorld()
  const t1cwd = join(w.root, 'ws-t1'); const t2cwd = join(w.root, 'ws-t2'); await mkdir(t1cwd, { recursive: true }); await mkdir(t2cwd, { recursive: true })
  const f1 = await createdFile(w, 't1', t1cwd, 'first.txt', 'first-bytes')
  const f2 = await createdFile(w, 't2', t2cwd, 'second.txt', 'second-bytes')
  w.trash.push({ sessionId: 't1', title: 'Trash One', cwd: t1cwd, deletedAt: 1700000000065 })
  w.trash.push({ sessionId: 't2', title: 'Trash Two', cwd: t2cwd, deletedAt: 1700000000066 })
  let releaseGate; const gate = new Promise((resolve) => { releaseGate = resolve })
  let markEntered; const entered = new Promise((resolve) => { markEntered = resolve })
  const c = w.center({ onPurge: async (sid) => { if (sid === 't1') { markEntered(); await gate } } })
  const scan = await c.scan(); const r1 = rowOf(scan, 't1', 'first.txt'); const r2 = rowOf(scan, 't2', 'second.txt')
  const plan1 = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t1'], cleanup: [{ sessionId: 't1', path: r1.path, sha256: r1.sha256 }] })
  const plan2 = await c.plan({ scanId: scan.scanId, purgeSessionIds: ['t2'], cleanup: [{ sessionId: 't2', path: r2.path, sha256: r2.sha256 }] })

  const first = c.execute({ planId: plan1.planId })
  await entered
  try {
    // Same plan and a different plan are both refused while the first is still running.
    await rejects(c.execute({ planId: plan1.planId }), 409, 'DSM_CLEANUP_BUSY')
    await rejects(c.execute({ planId: plan2.planId }), 409, 'DSM_CLEANUP_BUSY')
    await rejects(c.execute({ planId: plan2.planId, confirmReview: true }), 409, 'DSM_CLEANUP_BUSY')
    assert.deepEqual(w.purgeCalls, ['t1'])
    assert.equal(existsSync(f1), true); assert.equal(existsSync(f2), true)
    assert.equal(existsSync(historyPath(w)), false)
  } finally { releaseGate() }
  const out1 = await first
  assert.equal(out1.ok, true); assert.equal(out1.historyWarning, undefined)
  assert.equal(out1.result.status, 'completed'); assert.deepEqual(w.purgeCalls, ['t1'])
  assert.equal(existsSync(f1), false); assert.equal(existsSync(f2), true)

  // BUSY did not consume or invalidate plan2; after the first finishes it executes normally.
  const out2 = await c.execute({ planId: plan2.planId })
  assert.equal(out2.result.status, 'completed'); assert.deepEqual(w.purgeCalls, ['t1', 't2'])
  assert.equal(existsSync(f2), false)
  const hist = await c.history()
  assert.deepEqual(hist.items.map((x) => x.id), [out2.result.id, out1.result.id])
  await rejects(c.execute({ planId: plan1.planId }), 409, 'DSM_CLEANUP_PLAN_USED')
  assert.deepEqual(w.purgeCalls, ['t1', 't2'])
})

test('verifyCleanupTarget rechecks containment, file type and bytes immediately before deletion', async () => {
  const w = await makeWorld()
  const ws = join(w.root, 'ws-verify'); await mkdir(ws, { recursive: true })
  const file = await put(join(ws, 'a.txt'), 'hello')
  const good = sha('hello')
  assert.deepEqual(await verifyCleanupTarget({ path: file, workspace: ws, expectedSha256: good.toUpperCase() }), { ok: true, size: 5, sha256: good })
  assert.deepEqual(await verifyCleanupTarget({ path: file, workspace: ws, expectedSha256: sha('other') }), { ok: false, reason: 'changed', sha256: good })
  assert.deepEqual(await verifyCleanupTarget({ path: join(ws, 'missing.txt'), workspace: ws, expectedSha256: good }), { ok: false, reason: 'gone' })
  const dir = join(ws, 'dir'); await mkdir(dir); await writeFile(join(dir, 'inner.txt'), 'hello')
  assert.deepEqual(await verifyCleanupTarget({ path: dir, workspace: ws, expectedSha256: good }), { ok: false, reason: 'not-regular-file' })
  assert.deepEqual(await verifyCleanupTarget({ path: 'relative/a.txt', workspace: ws, expectedSha256: good }), { ok: false, reason: 'invalid-path' })
  assert.deepEqual(await verifyCleanupTarget({ path: file, workspace: '', expectedSha256: good }), { ok: false, reason: 'invalid-path' })
  assert.deepEqual(await verifyCleanupTarget({ path: file, workspace: join(w.root, 'ws-other'), expectedSha256: good }), { ok: false, reason: 'outside-workspace' })
  const missingWs = join(w.root, 'ws-missing')
  assert.deepEqual(await verifyCleanupTarget({ path: join(missingWs, 'a.txt'), workspace: missingWs, expectedSha256: good }), { ok: false, reason: 'unreadable' })

  // A junction inside the workspace pointing elsewhere: lexically inside, canonically outside.
  const outside = join(w.root, 'outside-real'); await mkdir(outside, { recursive: true })
  const secret = await put(join(outside, 'secret.txt'), 'secret')
  const parentLink = join(ws, 'linked-parent')
  await symlink(outside, parentLink, process.platform === 'win32' ? 'junction' : 'dir')
  assert.deepEqual(await verifyCleanupTarget({ path: join(parentLink, 'secret.txt'), workspace: ws, expectedSha256: sha('secret') }), { ok: false, reason: 'outside-workspace' })
  assert.equal(await readFile(secret, 'utf8'), 'secret')
  // A link as the final component is never a regular file, even if it points at one.
  const finalLink = join(ws, 'final-link')
  await symlink(outside, finalLink, process.platform === 'win32' ? 'junction' : 'dir')
  assert.deepEqual(await verifyCleanupTarget({ path: finalLink, workspace: ws, expectedSha256: sha('secret') }), { ok: false, reason: 'not-regular-file' })

  // Same path, different bytes than the analysis saw.
  await writeFile(file, 'hello-changed')
  assert.deepEqual(await verifyCleanupTarget({ path: file, workspace: ws, expectedSha256: good }), { ok: false, reason: 'changed', sha256: sha('hello-changed') })
})

test('legacy artifact cleanup re-hashes each file immediately before unlink and reports honest results', async () => {
  const legacyPlan = (cwd, entries) => entries.map(([path, name, content]) => ({ sessionId: 't1', path, name, sha256: sha(content), cwd, title: 'T1' }))

  // (a) The analysis hash goes stale after the first unlink: the second file must not be removed.
  {
    const w = await makeWorld(); const t1cwd = join(w.root, 'ws-t1'); await mkdir(t1cwd, { recursive: true })
    const f1 = await createdFile(w, 't1', t1cwd, 'one.txt', 'one-bytes')
    const f2 = await createdFile(w, 't1', t1cwd, 'two.txt', 'two-bytes')
    const plan = legacyPlan(t1cwd, [[f1, 'one.txt', 'one-bytes'], [f2, 'two.txt', 'two-bytes']])
    const unlinkCalls = []
    const summary = await runLegacyArtifactCleanup(plan, {
      readTrash: async () => ({ items: [] }), rewindRoot: w.rewindRoot,
      unlink: async (p) => { unlinkCalls.push(p); if (p === f1) await writeFile(f2, 'tampered-after-analysis'); await unlink(p) },
    })
    assert.deepEqual(summary, {
      requested: 2, removed: 1, skipped: 1, failed: 0,
      items: [
        { sessionId: 't1', path: f1, name: 'one.txt', status: 'removed' },
        { sessionId: 't1', path: f2, name: 'two.txt', status: 'skipped', reason: 'changed' },
      ],
    })
    assert.deepEqual(unlinkCalls, [f1])
    assert.equal(existsSync(f1), false)
    assert.equal(await readFile(f2, 'utf8'), 'tampered-after-analysis')
  }
  // (b) A file swapped for a directory during the run is skipped as not-regular-file; nothing recurses into it.
  {
    const w = await makeWorld(); const t1cwd = join(w.root, 'ws-t1'); await mkdir(t1cwd, { recursive: true })
    const f1 = await createdFile(w, 't1', t1cwd, 'one.txt', 'one-bytes')
    const f2 = await createdFile(w, 't1', t1cwd, 'two.txt', 'two-bytes')
    const plan = legacyPlan(t1cwd, [[f1, 'one.txt', 'one-bytes'], [f2, 'two.txt', 'two-bytes']])
    const unlinkCalls = []
    const summary = await runLegacyArtifactCleanup(plan, {
      readTrash: async () => ({ items: [] }), rewindRoot: w.rewindRoot,
      unlink: async (p) => { unlinkCalls.push(p); if (p === f1) { await rm(f2); await mkdir(f2); await writeFile(join(f2, 'inner.txt'), 'inner') } await unlink(p) },
    })
    assert.equal(summary.requested, 2); assert.equal(summary.removed, 1); assert.equal(summary.skipped, 1); assert.equal(summary.failed, 0)
    assert.deepEqual(summary.items, [
      { sessionId: 't1', path: f1, name: 'one.txt', status: 'removed' },
      { sessionId: 't1', path: f2, name: 'two.txt', status: 'skipped', reason: 'not-regular-file' },
    ])
    assert.deepEqual(unlinkCalls, [f1])
    assert.equal(existsSync(f1), false); assert.equal(existsSync(f2), true)
    assert.equal(await readFile(join(f2, 'inner.txt'), 'utf8'), 'inner')
  }
  // (c) A plan digest that no longer matches the fresh analysis is skipped without even verifying.
  {
    const w = await makeWorld(); const t1cwd = join(w.root, 'ws-t1'); await mkdir(t1cwd, { recursive: true })
    const f1 = await createdFile(w, 't1', t1cwd, 'planned.txt', 'real-bytes')
    const plan = [{ sessionId: 't1', path: f1, name: 'planned.txt', sha256: sha('some-other-bytes'), cwd: t1cwd, title: 'T1' }]
    let verifyCalls = 0; let unlinkCalls = 0
    const summary = await runLegacyArtifactCleanup(plan, {
      readTrash: async () => ({ items: [] }), rewindRoot: w.rewindRoot,
      verify: async () => { verifyCalls++; return { ok: true } },
      unlink: async () => { unlinkCalls++ },
    })
    assert.deepEqual(summary, { requested: 1, removed: 0, skipped: 1, failed: 0, items: [{ sessionId: 't1', path: f1, name: 'planned.txt', status: 'skipped', reason: 'changed' }] })
    assert.equal(verifyCalls, 0); assert.equal(unlinkCalls, 0); assert.equal(await readFile(f1, 'utf8'), 'real-bytes')
  }
  // (d) A session still in the trash is never touched by legacy artifact cleanup.
  {
    const w = await makeWorld(); const t1cwd = join(w.root, 'ws-t1'); await mkdir(t1cwd, { recursive: true })
    const f1 = await createdFile(w, 't1', t1cwd, 'one.txt', 'one-bytes')
    const f2 = await createdFile(w, 't1', t1cwd, 'two.txt', 'two-bytes')
    const plan = legacyPlan(t1cwd, [[f1, 'one.txt', 'one-bytes'], [f2, 'two.txt', 'two-bytes']])
    const analyzed = []; let unlinkCalls = 0
    const summary = await runLegacyArtifactCleanup(plan, {
      readTrash: async () => ({ items: [{ sessionId: 't1', title: 'T1', cwd: t1cwd }] }), rewindRoot: w.rewindRoot,
      analyze: async (arg) => { analyzed.push(arg); return { sessions: [] } },
      unlink: async () => { unlinkCalls++ },
    })
    assert.deepEqual(analyzed[0].sessions, [])
    assert.deepEqual(summary, {
      requested: 2, removed: 0, skipped: 2, failed: 0,
      items: [
        { sessionId: 't1', path: f1, name: 'one.txt', status: 'skipped', reason: 'session-not-purged' },
        { sessionId: 't1', path: f2, name: 'two.txt', status: 'skipped', reason: 'session-not-purged' },
      ],
    })
    assert.equal(unlinkCalls, 0); assert.equal(existsSync(f1), true); assert.equal(existsSync(f2), true)
  }
  // (e) Unlink failures are counted: EACCES is failed, ENOENT is skipped as already gone.
  {
    const w = await makeWorld(); const t1cwd = join(w.root, 'ws-t1'); await mkdir(t1cwd, { recursive: true })
    const f1 = await createdFile(w, 't1', t1cwd, 'denied.txt', 'denied-bytes')
    const f2 = await createdFile(w, 't1', t1cwd, 'vanished.txt', 'vanished-bytes')
    const plan = legacyPlan(t1cwd, [[f1, 'denied.txt', 'denied-bytes'], [f2, 'vanished.txt', 'vanished-bytes']])
    const summary = await runLegacyArtifactCleanup(plan, {
      readTrash: async () => ({ items: [] }), rewindRoot: w.rewindRoot,
      unlink: async (p) => { const e = new Error(p === f1 ? 'EACCES: denied' : 'ENOENT: gone'); e.code = p === f1 ? 'EACCES' : 'ENOENT'; throw e },
    })
    assert.equal(summary.requested, 2); assert.equal(summary.removed, 0); assert.equal(summary.skipped, 1); assert.equal(summary.failed, 1)
    assert.deepEqual(summary.items[0], { sessionId: 't1', path: f1, name: 'denied.txt', status: 'failed', reason: 'unlink-failed', error: 'EACCES: denied' })
    assert.deepEqual(summary.items[1], { sessionId: 't1', path: f2, name: 'vanished.txt', status: 'skipped', reason: 'gone' })
    assert.equal(existsSync(f1), true); assert.equal(existsSync(f2), true)
  }
})
