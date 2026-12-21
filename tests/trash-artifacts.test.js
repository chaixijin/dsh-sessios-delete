import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, mkdir, writeFile, rm, symlink, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { analyzeTrashArtifacts, isInsideWorkspace, defaultRewindDir } from '../src/trash-artifacts.js'

function sha(s) { return createHash('sha256').update(s).digest('hex') }

async function put(root, rel, text) {
  const file = join(root, rel)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, text)
  return file
}

async function checkpoint(root, sid, name, time, files) {
  const dir = join(root, 'rewind-snapshots', 'session-' + sid, 'checkpoints')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, name), JSON.stringify({ store: 3, messageId: name, time, files }))
}

test('rewind ledger classifies created files without touching anything', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsd-artifacts-'))
  try {
    const ws = join(root, 'ws')
    const rew = join(root, 'rewind-snapshots')
    await mkdir(ws, { recursive: true })
    const same = await put(ws, 'new-same.txt', 'same')
    const changed = await put(ws, 'new-changed.txt', 'first')
    const pre = await put(ws, 'pre.txt', 'old')
    const shared = await put(ws, 'shared.txt', 'share')
    const outside = await put(root, 'outside.txt', 'out')
    const io = { root, ws, rew, same, changed, pre, shared, outside }
    const lastStep = await put(ws, 'last-step.txt', 'again')
    const noBlob = await put(ws, 'missing-blob.txt', 'x')
    const dir = join(ws, 'subdir'); await mkdir(dir)
    const names = {
      [same]: null, [changed]: null, [pre]: 'prehash', [shared]: null,
      [outside]: null, [join(ws, 'gone.txt')]: null, [lastStep]: null,
      [noBlob]: null, [dir]: null, [join(ws, 'relative.txt')]: null,
    }
    const p = (name, blob, extra = {}) => [name, { blob, size: blob ? 1 : 0, mode: 0o100644, ...extra }]
    await checkpoint(root, 's1', 'a.json', 100, Object.fromEntries([
      p(same, null), p(changed, null), p(pre, 'prehash'), p(shared, null), p(outside, null),
      p(join(ws, 'gone.txt'), null), p(lastStep, null), p(noBlob, null), p(dir, null), p('relative.txt', null),
    ]))
    await mkdir(join(rew, 'session-s1', 'versions'), { recursive: true })
    await writeFile(join(rew, 'session-s1', 'versions', 'old'), 'old')
    await writeFile(join(rew, 'session-s1', 'versions', 'prehash'), 'old')
    await writeFile(join(rew, 'session-s1', 'versions', 'sameblob'), 'same')
    await checkpoint(root, 's1', 'b.json', 200, Object.fromEntries([
      p(same, 'sameblob'), p(changed, 'old'), p(pre, 'prehash'), p(shared, null), p(outside, null),
      p(lastStep, null), p(noBlob, 'not-there'), p(dir, null), p('relative.txt', null),
    ]))
    // another conversation's ledger references shared.txt too
    await checkpoint(root, 's2', 'x.json', 50, Object.fromEntries([p(shared, null)]))
    const res = await analyzeTrashArtifacts({ sessions: [{ sessionId: 'session-s1', title: 'T', cwd: ws }], rewindRoot: rew })
    assert.equal(res.ok, true)
    assert.equal(res.available, true)
    const s = res.sessions[0]
    assert.equal(s.hasLedger, true)
    const by = Object.fromEntries(s.files.map((f) => [f.name, f]))
    assert.equal(by['new-same.txt'].tier, 'safe')
    assert.equal(by['new-same.txt'].allowed, true)
    assert.equal(by['new-same.txt'].sha256, sha('same'))
    assert.equal(by['new-same.txt'].firstSeenAt, new Date(100).toISOString())
    assert.equal(by['new-same.txt'].lastSnapshotAt, new Date(200).toISOString())
    assert.equal(by['new-changed.txt'].tier, 'review')
    assert.equal(by['new-changed.txt'].reason, 'changed')
    assert.equal(by['new-changed.txt'].allowed, true)
    assert.equal(by['pre.txt'].tier, 'protected')
    assert.equal(by['pre.txt'].reason, 'pre-existing')
    assert.deepEqual(by['shared.txt'].sharedWith, ['session-s2'])
    assert.equal(by['shared.txt'].tier, 'protected')
    assert.equal(by['shared.txt'].reason, 'shared')
    assert.equal(by['outside.txt'].reason, 'outside-workspace')
    assert.equal(by['gone.txt'].tier, 'gone')
    assert.equal(by['gone.txt'].allowed, false)
    assert.equal(by['last-step.txt'].reason, 'last-step')
    assert.equal(by['last-step.txt'].tier, 'review')
    assert.equal(by['missing-blob.txt'].reason, 'baseline-unavailable')
    assert.equal(by['subdir'].reason, 'not-regular-file')
    assert.equal(by['relative.txt'].reason, 'invalid-path')
    const none = await analyzeTrashArtifacts({ sessions: [{ sessionId: 'nope', cwd: ws }], rewindRoot: rew })
    assert.equal(none.sessions[0].hasLedger, false)
    assert.equal(none.sessions[0].files.length, 0)
    assert.equal(none.totals.safe, 0)
    // files and the ledger must still exist after analysis
    assert.equal((await (await import('node:fs/promises')).stat(same)).isFile(), true)
    assert.equal((await (await import('node:fs/promises')).stat(outside)).isFile(), true)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('inside workspace rejects the root itself, sibling prefixes and relative paths', () => {
  const ws = join(tmpdir(), 'ws')
  assert.equal(isInsideWorkspace(join(ws, 'a.txt'), ws), true)
  assert.equal(isInsideWorkspace(ws, ws), false)
  assert.equal(isInsideWorkspace(join(tmpdir(), 'ws-evil', 'a.txt'), ws), false)
  assert.equal(isInsideWorkspace(join(tmpdir(), 'other.txt'), ws), false)
  assert.equal(isInsideWorkspace('relative.txt', ws), false)
  assert.equal(isInsideWorkspace(join(ws, 'a.txt'), ''), false)
})

test('missing rewind directory is reported as unavailable, not an error', async () => {
  const res = await analyzeTrashArtifacts({ sessions: [{ sessionId: 's', cwd: '/tmp' }], rewindRoot: join(tmpdir(), 'no-such-dir-' + Date.now()) })
  assert.equal(res.ok, true)
  assert.equal(res.available, false)
  assert.equal(res.sessions[0].hasLedger, false)
})

test('default rewind dir honors explicit override and DSH_HOME', () => {
  assert.equal(defaultRewindDir({ DSH_SESSIONS_MANAGER_REWIND_DIR: '/x/rew' }), resolve('/x/rew'))
  assert.equal(defaultRewindDir({ DSH_HOME: '/x/home' }), join(resolve('/x/home'), 'rewind-snapshots'))
})
test('a directory link that escapes the workspace is protected, even when the ledger path is lexically inside', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsd-artifacts-link-'))
  try {
    const ws = join(root, 'ws')
    const outsideDir = join(root, 'outside')
    await mkdir(ws, { recursive: true })
    await mkdir(outsideDir, { recursive: true })
    const outsideFile = await put(outsideDir, 'escaped.txt', 'created elsewhere')
    const linkedDir = join(ws, 'linked')
    await symlink(outsideDir, linkedDir, process.platform === 'win32' ? 'junction' : 'dir')
    const listedPath = join(linkedDir, 'escaped.txt')
    await checkpoint(root, 's3', 'a.json', 100, { [listedPath]: { blob: null, size: 0, mode: 0o100644 } })
    const res = await analyzeTrashArtifacts({ sessions: [{ sessionId: 'session-s3', cwd: ws }], rewindRoot: join(root, 'rewind-snapshots') })
    const row = res.sessions[0].files[0]
    assert.equal(row.path, listedPath)
    assert.equal(row.existsNow, true)
    assert.equal(row.allowed, false)
    assert.equal(row.tier, 'protected')
    assert.equal(row.reason, 'outside-workspace')
    assert.equal((await stat(outsideFile)).isFile(), true, 'preview must not touch the target')
  } finally { await rm(root, { recursive: true, force: true }) }
})
