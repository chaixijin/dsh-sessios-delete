// Integration coverage for explicit workspace-file cleanup on permanent delete.
// The rewind ledger only supplies evidence; the explicit request is bound to
// content hashes and is rechecked before the session log is purged.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { Readable } from 'node:stream'
import { createHash } from 'node:crypto'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'

let root, routes, cases, savedEnv
const sha = (s) => createHash('sha256').update(s).digest('hex')
const S1 = 'session-art-1'
const S2 = 'session-art-2'
const S3 = 'session-art-3'
const S4 = 'session-art-4'

async function put(file, text) { await mkdir(dirname(file), { recursive: true }); await writeFile(file, text); return file }
async function checkpoint(sid, name, time, files) {
  const dir = join(root, 'rewind-snapshots', sid, 'checkpoints')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, name), JSON.stringify({ store: 3, messageId: name, time, files: Object.fromEntries(Object.entries(files).map(([p, blob]) => [p, { blob, size: 1, mode: 0o100644 }])) }))
}
async function blob(sid, name, content) { await put(join(root, 'rewind-snapshots', sid, 'versions', name), content) }

before(async () => {
  savedEnv = { trash: process.env.DSH_SESSIONS_MANAGER_TRASH_DIR, star: process.env.DSH_SESSIONS_MANAGER_STAR_DIR, rewind: process.env.DSH_SESSIONS_MANAGER_REWIND_DIR }
  root = await mkdtemp(join(tmpdir(), 'dsd-art-route-'))
  const trashDir = join(root, 'trash')
  process.env.DSH_SESSIONS_MANAGER_TRASH_DIR = trashDir
  process.env.DSH_SESSIONS_MANAGER_STAR_DIR = join(root, 'state')
  process.env.DSH_SESSIONS_MANAGER_PENDING_DIR = join(root, 'pending')
  process.env.DSH_SESSIONS_MANAGER_REWIND_DIR = join(root, 'rewind-snapshots')
  await mkdir(trashDir, { recursive: true })
  const [{ apply }, { projectKeyFor, encodeSegmentFor }] = await Promise.all([
    import(`../src/index.js?art-route=${Date.now()}`),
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
  await register(S1, 'ws-a', 'Artifacts one', Date.now())
  await register(S2, 'ws-b', 'Artifacts two', Date.now())
  await register(S3, 'ws-c', 'Old retention', Date.now() - 10 * 86400000)
  await register(S4, 'ws-d', 'Changed after preview', Date.now())

  // s1: one unchanged creation, one modified creation, one pre-existing file,
  // one unselected creation, and one file also referenced by s2's ledger.
  const a = root + '/ws-a'
  await put(a + '/created.txt', 'created-one')
  await put(a + '/changed.txt', 'new-content')
  await put(a + '/preexisting.txt', 'keep-me')
  await put(a + '/not-selected.txt', 'leave-me')
  await put(a + '/shared.txt', 'shared-file')
  for (const [name, content] of [['created', 'created-one'], ['old', 'old-content'], ['pre', 'keep-me'], ['unselected', 'leave-me'], ['shared', 'shared-file']]) await blob(S1, name, content)
  const first = { [a + '/created.txt']: null, [a + '/changed.txt']: null, [a + '/not-selected.txt']: null, [a + '/shared.txt']: null, [a + '/preexisting.txt']: 'pre' }
  await checkpoint(S1, 'a.json', 100, first)
  await checkpoint(S1, 'b.json', 200, { [a + '/created.txt']: 'created', [a + '/changed.txt']: 'old', [a + '/not-selected.txt']: 'unselected', [a + '/shared.txt']: 'shared', [a + '/preexisting.txt']: 'pre' })

  const b = root + '/ws-b'
  await put(b + '/b-created.txt', 'batch-one')
  await blob(S2, 'bcreated', 'batch-one')
  await checkpoint(S2, 'a.json', 50, { [a + '/shared.txt']: null })
  await checkpoint(S2, 'b.json', 150, { [a + '/shared.txt']: null, [b + '/b-created.txt']: null })
  await checkpoint(S2, 'c.json', 250, { [a + '/shared.txt']: null, [b + '/b-created.txt']: 'bcreated' })

  const c = root + '/ws-c'
  await put(c + '/c-created.txt', 'auto-file')
  await blob(S3, 'created', 'auto-file')
  await checkpoint(S3, 'a.json', 100, { [c + '/c-created.txt']: null })
  await checkpoint(S3, 'b.json', 200, { [c + '/c-created.txt']: 'created' })

  const d = root + '/ws-d'
  await put(d + '/stale.txt', 'v1')
  await blob(S4, 'old', 'v1')
  await checkpoint(S4, 'a.json', 100, { [d + '/stale.txt']: null })
  await checkpoint(S4, 'b.json', 200, { [d + '/stale.txt']: 'old' })

  await writeFile(join(trashDir, 'index.json'), JSON.stringify({
    schemaVersion: 2, settings: { retentionDays: 1 },
    items: [...cases].map(([sessionId, v]) => ({ sessionId, title: v.title, cwd: v.cwd, deletedAt: v.deletedAt })),
    purgedSessionIds: [],
  }))

  let writeOpenCount = 0
  const sp = {
    root,
    async list() { return [] },
    async stat(id) { const k = cases.get(id); return k && existsSync(k.sessionDir) ? { header: k.header, revision: 'r1', sizeBytes: 22 } : undefined },
    async open(id, access) {
      const k = cases.get(id)
      if (!k) throw new Error('missing session ' + id)
      if (access === 'write') writeOpenCount++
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
  for (const [k, v] of [['DSH_SESSIONS_MANAGER_TRASH_DIR', savedEnv.trash], ['DSH_SESSIONS_MANAGER_STAR_DIR', savedEnv.star], ['DSH_SESSIONS_MANAGER_REWIND_DIR', savedEnv.rewind]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
})

async function call(path, body = {}) {
  const req = Readable.from([Buffer.from(JSON.stringify(body))])
  let status = 200, text = ''
  const res = { writeHead: (value) => { status = value }, end: (value) => { text += value || '' } }
  await routes.get(path)(req, res)
  return { status, body: JSON.parse(text) }
}
const artifactPreview = async () => (await call('/archived-sessions/trash/artifacts', {})).body
const storeNow = () => JSON.parse(readFileSync(join(root, 'trash', 'index.json'), 'utf8'))
const rowOf = (preview, sid, path) => preview.sessions.find((s) => s.sessionId === sid)?.files.find((f) => f.path === path)

test('preview is read-only and reports safe, review and protected evidence', async () => {
  const beforeStore = readFileSync(join(root, 'trash', 'index.json'), 'utf8')
  const beforeFile = await readFile(root + '/ws-a/created.txt', 'utf8')
  const { status, body } = await call('/archived-sessions/trash/artifacts', {})
  assert.equal(status, 200)
  assert.equal(body.available, true)
  assert.equal(body.maxCleanupFiles, 500)
  const a = root + '/ws-a'
  assert.equal(rowOf(body, S1, a + '/created.txt').tier, 'safe')
  assert.equal(rowOf(body, S1, a + '/changed.txt').tier, 'review')
  assert.equal(rowOf(body, S1, a + '/changed.txt').reason, 'changed')
  assert.equal(rowOf(body, S1, a + '/preexisting.txt').reason, 'pre-existing')
  assert.equal(rowOf(body, S1, a + '/shared.txt').reason, 'shared')
  assert.equal(rowOf(body, S1, a + '/shared.txt').allowed, false)
  assert.equal(readFileSync(join(root, 'trash', 'index.json'), 'utf8'), beforeStore)
  assert.equal(await readFile(root + '/ws-a/created.txt', 'utf8'), beforeFile)
})

test('a protected or cross-session cleanup entry is rejected before the session is purged', async () => {
  const preview = await artifactPreview()
  const created = rowOf(preview, S1, root + '/ws-a/created.txt')
  const tooBroad = await call('/archived-sessions/trash/purge', { sessionId: S1, cleanup: [{ sessionId: S1, path: created.path, sha256: created.sha256 }, { sessionId: S1, path: root + '/ws-a/preexisting.txt', sha256: sha('keep-me') }] })
  assert.equal(tooBroad.status, 409)
  assert.equal(tooBroad.body.code, 'DSM_CLEANUP_PLAN_STALE')
  const wrongOwner = await call('/archived-sessions/trash/purge', { sessionId: S1, cleanup: [{ sessionId: S2, path: root + '/ws-b/b-created.txt', sha256: sha('batch-one') }] })
  assert.equal(wrongOwner.status, 409)
  assert.equal(wrongOwner.body.code, 'DSM_CLEANUP_NOT_ALLOWED')
  assert.equal(existsSync(cases.get(S1).logPath), true, 'the failed preflight means session log untouched')
  assert.equal(existsSync(root + '/ws-a/created.txt'), true)
  assert.ok(storeNow().items.some((it) => it.sessionId === S1))
})

test('single purge cleans only the explicitly selected created files', async () => {
  const preview = await artifactPreview()
  const a = root + '/ws-a'
  const created = rowOf(preview, S1, a + '/created.txt')
  const changed = rowOf(preview, S1, a + '/changed.txt')
  const { status, body } = await call('/archived-sessions/trash/purge', { sessionId: S1, cleanup: [
    { sessionId: S1, path: created.path, sha256: created.sha256 },
    { sessionId: S1, path: changed.path, sha256: changed.sha256 },
  ] })
  assert.equal(status, 200, JSON.stringify(body))
  assert.equal(body.purged, true)
  assert.equal(body.cascaded, 0)
  assert.equal(body.artifactCleanup.requested, 2)
  assert.equal(body.artifactCleanup.removed, 2)
  assert.equal(body.artifactCleanup.failed, 0)
  assert.equal(existsSync(a + '/created.txt'), false)
  assert.equal(existsSync(a + '/changed.txt'), false)
  assert.equal(existsSync(a + '/preexisting.txt'), true)
  assert.equal(existsSync(a + '/not-selected.txt'), true)
  assert.equal(existsSync(a + '/shared.txt'), true)
  assert.equal(existsSync(cases.get(S1).logPath), false)
})

test('a file changed after preview rejects the whole purge, then a fresh hash can be confirmed', async () => {
  const d = root + '/ws-d'
  const first = rowOf(await artifactPreview(), S4, d + '/stale.txt')
  assert.equal(first.tier, 'safe')
  await writeFile(d + '/stale.txt', 'v2')
  const stale = await call('/archived-sessions/trash/purge', { sessionId: S4, cleanup: [{ sessionId: S4, path: first.path, sha256: first.sha256 }] })
  assert.equal(stale.status, 409)
  assert.equal(stale.body.code, 'DSM_CLEANUP_PLAN_STALE')
  assert.equal(existsSync(cases.get(S4).logPath), true)
  assert.equal(existsSync(d + '/stale.txt'), true)
  const second = rowOf(await artifactPreview(), S4, d + '/stale.txt')
  assert.equal(second.tier, 'review')
  assert.equal(second.reason, 'changed')
  assert.equal(second.sha256, sha('v2'))
  const ok = await call('/archived-sessions/trash/purge', { sessionId: S4, cleanup: [{ sessionId: S4, path: second.path, sha256: second.sha256 }] })
  assert.equal(ok.status, 200, JSON.stringify(ok.body))
  assert.equal(ok.body.artifactCleanup.removed, 1)
  assert.equal(existsSync(d + '/stale.txt'), false)
})

test('purge-many accepts a cleanup list and reports one aggregate summary', async () => {
  const preview = await artifactPreview()
  const row = rowOf(preview, S2, root + '/ws-b/b-created.txt')
  const { status, body } = await call('/archived-sessions/trash/purge-many', { sessionIds: [S2], cleanup: [{ sessionId: S2, path: row.path, sha256: row.sha256 }] })
  assert.equal(status, 200, JSON.stringify(body))
  assert.equal(body.purged, 1)
  assert.equal(body.artifactCleanup.requested, 1)
  assert.equal(body.artifactCleanup.removed, 1)
  assert.equal(existsSync(root + '/ws-b/b-created.txt'), false)
  assert.equal(existsSync(cases.get(S2).logPath), false)
})

test('retention expiry purges the session but never deletes its workspace files', async () => {
  const list = await call('/archived-sessions/trash/list', {})
  assert.equal(list.status, 200)
  assert.equal(existsSync(cases.get(S3).logPath), false, 'old trashed session should be auto-purged by list')
  assert.equal(existsSync(root + '/ws-c/c-created.txt'), true, 'automatic expiry must not clean workspace artifacts')
  assert.ok(!storeNow().items.some((it) => it.sessionId === S3))
})

test('invalid cleanup payload is rejected without purging anything', async () => {
  // No sessions are left for this payload shape check; use a syntactically invalid list.
  const bad = await call('/archived-sessions/trash/purge', { sessionId: 'session-not-in-trash', cleanup: 'not-an-array' })
  assert.equal(bad.status, 400)
  assert.equal(bad.body.code, 'DSM_CLEANUP_INVALID')
})
