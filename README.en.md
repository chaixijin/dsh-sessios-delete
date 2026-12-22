# dsh-sessions-delete · Session Cleanup Center

> [中文](./README.md) | English | [Changelog](./CHANGES.md)

A cleanup center for DeepSeek Harness (DSH): recycle-bin sessions, orphaned rewind ledgers, and workspace files created during a session live in one place. **Scanning and planning are read-only. Nothing in the workspace is cleaned by default; it happens only after you explicitly select items and confirm.**

> An MIT-licensed fork of [TOBYCAI/dsh-sessions-manager](https://github.com/TOBYCAI/dsh-sessions-manager) v3.9.8; not an upstream release. The repository keeps the historical spelling `chaixijin/dsh-sessios-delete`; the npm package name and plugin id are `dsh-sessions-delete`.

![Session cleanup center illustration: review candidate files and open their folder](./docs/preview.svg)

## What v4 provides

Open **Settings → Session Manager** to enter the new cleanup center:

| Workspace | Purpose |
|---|---|
| **Overview** | Last scan totals and byte counts, the unchanged / changed / protected breakdown, recycle-bin and orphan-ledger entry points, and recent cleanup results. |
| **Sessions** | Keeps the previous management tools: search, filters, archive, restore, cross-workspace moves, tags, stars, subagent/fork lineage, empty-session cleanup, saved filters, storage usage, and auto-archive. |
| **Recycle bin** | Restore soft-deleted sessions. Permanent deletion now generates a reviewable cleanup plan and requires explicit confirmation, for one session or a batch. |
| **Orphan files** | Groups whose session log is gone but whose `rewind-snapshots` ledger remains. Search by filename, path, title or ID; filter by workspace/risk/type and sort. Only eligible regular files with evidence are selectable. |
| **Cleanup history** | Reads durably stored host results: sessions, files, ledgers, freed bytes, skipped/failed reasons. Expand, refresh, and export as JSON. |

File rows in Orphan files, the file picker for permanent deletion, plan review, execution results, and cleanup history all have an **Open containing folder** button. It reveals the file in the system file manager (Explorer selects it on Windows; if the file is already gone, only its existing parent folder is opened) so you can verify it before cleanup. This is read-only: it never ticks a checkbox, changes a plan, or deletes anything. Only paths present in a current scan or the durable cleanup history are accepted.

## Safety properties

1. **No file is preselected.** With nothing selected, permanent deletion removes only the session log as before. There is no “always delete files too” switch. Retention expiry still never touches workspace files.
2. **Scan → plan → confirm.** `scan` and `plan` are read-only. A plan is a short-lived, single-use capability token. Execution rescans and validates the whole plan first; any mismatch returns 409 before the first side effect.
3. **Only unchanged files can be bulk-selected.** “Select all unchanged” never includes changed/review rows. Review rows require individual selection and an additional explicit confirmation before execution. At most 500 files per plan.
4. **Protected rows cannot be selected.** Examples: existed before the session, referenced by another ledger, unknown workspace, path outside the session `cwd`, escaping via a directory link/junction, not a regular file, or unreadable.
5. **Every file is rechecked immediately before unlinking.** Both the lexical and real path must stay inside the workspace; `lstat` must report a regular file; SHA-256 must still match; size, mtime and inode are checked again just before `unlink`. Cleanup unlinks individual files only and never follows file symlinks or recursively deletes a workspace directory.
6. **Session first, then its files.** A recycle-bin plan invokes the normal permanent session purge first. Files for that session are processed only after its purge succeeded. If a file is later skipped or unlink fails, the session is not restored; the result truthfully reports partial/failed status and reasons.
7. **An orphan ledger is removed only when explicitly requested.** It is kept by default. It is removed only if all selected files in that orphan group succeeded (or none were selected), and after verifying that the ledger is still a non-link direct child of the rewind root.
8. **An uncertain result is not reported as cancelled.** On a network interruption or 5xx, the UI tells you to check cleanup history instead of retrying the deletion automatically. Completed, partial, failed and history-write-warning outcomes come from the host response.

## Cleaning orphan files

An orphan has no live session log and no recycle-bin entry, but its `rewind-snapshots` ledger still exists. This can happen when a session log was removed earlier without clearing its ledger.

1. Open **Orphan files** and review the host evidence grouped by session. Title and workspace come only from DSH’s projection cache; if absent they stay unknown and the related files remain protected. They are never guessed from the path.
2. Narrow down with search, workspace, risk, type and sorting; check the full paths. Check rows individually or bulk-select only **unchanged** rows.
3. Generate a plan. The confirmation lists files, sessions and totals. If any changed row is selected, tick the separate review confirmation. You may also tick “also remove these orphan ledgers”; it is off by default.
4. Only your explicit confirm calls execute. Review the real result, and open **Cleanup history** to verify or export it if needed.

### Evidence tiers

Evidence comes from DSH `rewind-snapshots` ledgers (default `~/.dsh/rewind-snapshots`; `DSH_HOME` is honoured; override with `DSH_SESSIONS_MANAGER_REWIND_DIR`). If the ledger is missing/corrupt or has no record, the plugin never guesses files from tool-call logs.

| Tier | Meaning |
|---|---|
| **Unchanged · eligible** | The first ledger record says the path did not exist; it exists now as a regular file inside the workspace, is referenced only by this session’s ledger, and its current content matches the last snapshot. |
| **Changed · needs confirmation** | Same session-created evidence, but current content differs from the last snapshot, there is no content baseline, or the blob cannot be read. Individually selectable with an extra confirmation. |
| **Protected / missing** | Existed before the session, shared by another ledger, unknown workspace or path, outside the boundary, not a regular file, unreadable, or no longer exists. Never included in a plan. |

Only individual files recorded by a ledger are evaluated. The plugin does not infer ownership of whole directories or merge cleanup across sessions.

## Install

Requires DeepSeek Harness `^0.3.0-rc.4`; tested on DSH `0.3.0-rc.4`.

**The npm 4.2.0 release is not published yet.** For now, install the same version through DSH's built-in discovery index; it is pinned to a Git commit.

### Install from the DSH discovery page (available now)

Index URL:

```text
https://chaixijin.github.io/dsh-sessios-delete/market/index.json
```

1. In DSH, open **Plugins**, expand **Experimental plugins**, and enable **Custom plugin index**.
2. Open **Discover** next to **Installed**, choose **Add index source**, and paste the URL above.
3. Find **Session cleanup center**, confirm the source is `chaixijin/dsh-sessios-delete`, and install `4.2.0` (pinned Git commit `46de4ae`).

Do not enable it together with the original `dsh-sessions-manager` or the earlier local 3.10 fork under the misspelled package name: they expose the same routes and share the recycle-bin index. Uninstalling an old plugin does not delete sessions or recycle-bin contents.

```sh
# Remove the old plugin(s) you actually installed; this does not delete sessions
dsh plugin --profile desktop remove dsh-sessions-manager
dsh plugin --profile desktop remove dsh-sessios-delete  # if the earlier local 3.10 fork was installed
```

Restart DSH, then open **Settings → Session Manager**. For the web build, replace `desktop` with your profile. If an update still hits an old Host route error (for example 405 from Open containing folder), restart DSH and scan again.

### Local development install

To work on the source, run `npm install && npm run build` in this repository, then install with `dsh plugin --profile desktop add link:/absolute/path/to/dsh-sessios-delete`. Do not install the npm release at the same time: both use the same plugin id.

### Compatibility and data locations

- To stay compatible with existing recycle-bin data, the fork keeps the upstream `/archived-sessions/*` route prefix, old `localStorage` keys, state directory `~/.dsh/sessions-manager`, recycle-bin directory `~/.dsh/sessions-manager-trash`, and legacy environment names (`DSH_SESSIONS_MANAGER_*`). Renaming the package does not migrate or discard them.
- Cleanup history is `cleanup-history.json` in the plugin state directory (newest first, at most 100 entries, written atomically). It is separate from the recycle-bin index.
- Soft delete only records a recycle-bin entry; the log stays in its original directory, so moving it there frees no disk space. Reclaiming space requires a permanent purge and/or explicit file cleanup.
- The legacy read-only `/archived-sessions/trash/artifacts` preview and the optional `cleanup` payload of `trash/purge` and `trash/purge-many` remain supported; every deletion target is revalidated now as well.

## Development and verification

```sh
npm run build   # src -> lib (ESM host + CJS browser bundle, sourcemaps)
npm test        # node --test tests/*.test.js
```

- `src/cleanup-center.js`: scan, plan/execute state machine, revalidation and history. `src/trash-artifacts.js`: read-only evidence classification and deletion-target verification.
- `src/client/cleanup-center.jsx` and `cleanup-center-logic.js`: the five-workspace shell and pure logic. The existing `src/client/index.jsx` preserves session tools and wires the plan flow.
- API and UI design: [`docs/v4-api-contract.md`](./docs/v4-api-contract.md) and [`docs/v4-cleanup-center-design.md`](./docs/v4-cleanup-center-design.md).
- Tests cover unchanged/changed/protected/missing evidence, shared references and junction escape, all-or-nothing 409 preflight, plan expiry/single use/concurrency, rejection of incomplete scans, per-file revalidation, files only after successful session purge, partial results and ledger retention, corrupt history and history write failure, legacy payload compatibility, plus UI selection limits, no preselection, review confirmation and JSON export.
- Three older index tests (`move-notices`, `saved-filters`, `tag-index`) used to fail on Windows because `stat.mode` does not reflect POSIX `0600` there. Windows now skips those permission assertions; Linux CI still checks 0600.
- `locale/en.json`, `locale/zh.json`, `icon.svg` and `docs/DETAIL*.md` provide the localized title/description, icon and detail image metadata for DSH's plugin page. `package.json` declares the supported DSH version through `engines.dsh`.

## License and attribution

MIT. Original copyright and licence text remain in [LICENSE](./LICENSE); upstream names and links in inherited source are retained as attribution. See [CHANGES.md](./CHANGES.md) for fork changes.
