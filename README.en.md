# dsh-sessios-delete

> [中文](./README.md) | English

A session-deletion plugin for DeepSeek Harness (DSH): deleted sessions go to a recycle bin first. Before permanently deleting one, you can preview the files that its snapshot ledger shows it created and explicitly pick which workspace files to remove as well.

> An MIT-licensed fork of [TOBYCAI/dsh-sessions-manager](https://github.com/TOBYCAI/dsh-sessions-manager) v3.9.8. The package name and plugin id are now `dsh-sessios-delete`; this is not an upstream release.

## Safety properties

- **Deleting a session does not touch workspace files by default.** With nothing checked, it behaves like upstream: only the session log and plugin indexes are permanently removed.
- **Nothing is preselected.** Preview is read-only. You check files individually, or click “select all unchanged”. There is no “always delete files too” switch.
- **Retention expiry only removes session logs.** Automatic expiry never deletes workspace files.
- **Only evidenced, still-eligible regular files are offered.** Cleanup calls `unlink` on an individual file; it never removes a directory recursively or follows a file symlink.
- **The host revalidates before deleting.** A changed plan, ownership, file type, or SHA-256 returns 409 and the whole permanent-purge request aborts; preview again and confirm.

## Cleanup workflow

1. Open **Settings → Session Manager → Recycle Bin** and choose **Delete permanently** for one session, or empty the bin.
2. The dialog reads local rewind ledgers asynchronously and lists candidate files. A failed preview can be retried; confirmation stays unavailable until a preview loads.
3. Three groups are shown:
   - **Unchanged, eligible** — the ledger shows the file was created during the session and its current SHA-256 matches the last recorded content.
   - **Changed, needs confirmation** — it was created during the session, but its current content differs from the last snapshot, or there is no content baseline to compare.
   - **Protected / missing** — cannot be checked; only the reason is shown in a collapsed section.
4. Review full paths, then tick files yourself. At most 500 files can be cleaned in one request.
5. The host recomputes the whole batch before purging:
   - Any ineligible file or hash change returns 409. No session or workspace file is deleted; the dialog asks you to preview again.
   - On success, the normal permanent session purge runs first. Then the host recomputes candidates for the now-purged sessions, checks each SHA-256 again, and unlinks each chosen file.
   - If the session still has a trash record after the purge attempt, its files are not touched.
6. The response carries aggregate counts and a per-file result. **Session deletion is the primary operation:** if a file is skipped or `unlink` fails after the session is gone, the session is not restored. The UI reports skipped/failed counts and the first reason.

## How candidates are classified

Evidence comes from DSH’s `rewind-snapshots` ledgers (default `~/.dsh/rewind-snapshots`; `DSH_HOME` is honoured; override with `DSH_SESSIONS_MANAGER_REWIND_DIR`). If a ledger is missing, corrupt, or expired, the plugin does not guess from tool-call logs and offers no files.

| Result | Condition |
|---|---|
| Unchanged (selectable) | First ledger entry says the path was absent, it exists now, is a regular file inside the session’s `cwd`, is not referenced by another session’s ledger, its real path stays inside the workspace, and it matches the last recorded content |
| Changed (selectable) | Same checks, but content differs, the last state has no content baseline, or the snapshot blob is unavailable |
| Protected (not selectable) | Existed before the session; also referenced by another ledger; unknown workspace; outside `cwd` (including via a directory symlink/junction); not a regular file; unreadable |
| Missing | The path does not exist now |

The feature only evaluates files recorded in a ledger. A file referenced by more than one session stays protected; there is no combined cross-session cleanup.

## Install

This repository contains source and a local plugin package; it is **not published to npm**. Remove or disable the original `dsh-sessions-manager` first so both are not enabled together (they expose the same routes and write the same recycle-bin index). Removing the old plugin does not delete session logs or recycle-bin contents.

```sh
npm install
npm run build

# Uninstall the old plugin package (this does not delete sessions)
dsh plugin --profile desktop remove dsh-sessions-manager

# Install this checkout as a local plugin (use its absolute path)
dsh plugin --profile desktop add link:/absolute/path/to/dsh-sessios-delete
```

You can also add the local plugin directory from DSH’s **Plugins** page, then restart DSH and open **Settings → Session Manager**. The fork keeps upstream routes, `localStorage` keys, and state directories (`~/.dsh/sessions-manager` and `~/.dsh/sessions-manager-trash`) for compatibility with an existing recycle bin. If you use the web build, replace `desktop` with your actual profile.

## Retained upstream features

All dsh-sessions-manager v3.9.8 management features remain: cross-workspace moves, subagent/fork lineage, empty-session cleanup, stars and tags, saved filters, storage usage, recycle-bin restore, and the existing batch operations. File cleanup is offered only in the permanent-delete confirmation dialog; soft delete, restore, auto-archive, and retention expiry keep their original behaviour for workspace files.

## Development and verification

```sh
npm run build   # src -> lib (ESM host + CJS browser bundle, sourcemaps)
npm test        # node --test tests/*.test.js
```

- `src/trash-artifacts.js` is read-only classification and never writes files.
- New read-only endpoint: `POST /archived-sessions/trash/artifacts`. `trash/purge` and `trash/purge-many` accept an optional `cleanup: [{ sessionId, path, sha256 }]`; legacy requests without it behave as before.
- Tests cover unchanged/changed/protected/missing rows, absent ledgers, a directory link escaping the workspace, all-or-nothing 409 planning, rejected cross-session/protected entries, explicit-only unlinking, re-confirming a changed hash, bulk cleanup, retention expiry not touching files, and invalid payloads.
- Known upstream test baseline: on Windows, three older index tests fail because they assert chmod-style mode bits (`move-notices`, `saved-filters`, `tag-index`). Those assertions were left unchanged; Linux CI runs the full suite.

## License and attribution

MIT. Original copyright and licence text remain in [LICENSE](./LICENSE). Upstream names and links in inherited source are retained as attribution.
