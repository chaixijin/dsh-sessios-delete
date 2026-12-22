# v4 Cleanup Center — frozen v1 API contract for backend + frontend

All routes are POST JSON under `/archived-sessions/cleanup/`; existing `json`, `readJsonBody`, structured `{ok:false,code,error}` error conventions apply. The client never sends file contents and never authorizes with raw path alone.

## POST /archived-sessions/cleanup/scan
Request: `{}` (empty body allowed). Read-only. Returns:
`{ok, scanId, generatedAt, durationMs, available, complete, summary, groups, warnings}`

- `summary`: `{sessions, trashSessions, orphanSessions, liveLedgers, ledgers, candidateFiles, candidateBytes, safeFiles, safeBytes, reviewFiles, reviewBytes}`. Candidate = rows with allowed===true (safe+review). Bytes count existing regular files only.
- `groups[]`: `{sessionId,title,cwd,status:'trash'|'orphan',deletedAt,ledgerPresent,counts:{safe,review,protected,gone},files:[row]}`.
- `row`: existing analyzer fields plus `allowed` and `sha256`, at least `{sessionId,path,name,tier,reason,allowed,sizeNow,sha256,sharedWith}`. When tier is protected/gone, allowed=false and sha256 may null.
- `complete=false` whenever an index/ledger could not be fully trusted; execute must refuse to delete in that state. A missing projection cache is not incomplete: group still shown with cwd=null and its files protected `no-workspace`.
- Groups include all trash items, and orphan ledgers (in rewind but not live persistence and not trash). Live ledgers are summary only. Title/cwd for orphan may come only from projcache; never infer cwd from a path.
- `scanId` is ephemeral (memory + TTL ~10 min), used only as context for plan creation. Server rescan is authoritative at execute.

## POST /archived-sessions/cleanup/plan
Request: `{scanId, purgeSessionIds?:string[], cleanup?:[{sessionId,path,sha256}], removeOrphanLedgerIds?:string[]}`. Read-only.
- Validate against the cached scan and current trash state. Requirements: purge ids exist and status trash; cleanup rows exist, allowed===true and sha matches; remove ids exist, status orphan and ledgerPresent. At least one action; arrays optional and unique; cleanup max 500.
- Unknown/expired scan or any mismatch: 409 `DSM_CLEANUP_SCAN_EXPIRED` or `DSM_CLEANUP_PLAN_STALE`.
- Returns `{ok,planId,scanId,createdAt,expiresAt,requiresReview,actions:{purgeSessionIds,cleanup,removeOrphanLedgerIds},items:[selected cleanup rows],counts:{purgeSessions,cleanupFiles,cleanupBytes,safeFiles,reviewFiles,removeLedgers}}`.
- `requiresReview` is true when any selected cleanup file has tier 'review'. Plans expire (~10 min) and are single-use.

## POST /archived-sessions/cleanup/execute
Request: `{planId, confirmReview?:boolean}`. If `requiresReview` and confirmReview!==true → 409 `DSM_CLEANUP_REVIEW_REQUIRED` without effects.
- Unknown/expired/reused plan → 409 codes `DSM_CLEANUP_PLAN_EXPIRED` / `DSM_CLEANUP_PLAN_USED`; concurrent execution → 409 `DSM_CLEANUP_BUSY`. Input errors 400 `DSM_CLEANUP_INVALID`.
- Perform a fresh scan without using cached safety facts. If incomplete → 409 `DSM_CLEANUP_INCOMPLETE`. Revalidate every planned session/file/ledger before the first side effect: status, allowed, sha256/tier, ledger present, still same trash membership. Any mismatch → 409 `DSM_CLEANUP_PLAN_STALE` and **zero** deletions.
- After preflight: purge selected trash sessions via the existing unique purge path (incl. cascade). Cleanup a trash group's files only when that session purge succeeded. Orphan files need no session purge. Immediately before each unlink re-lstat/re-hash and stay inside workspace; skip/fail honestly if changed. Only unlink regular files; never recursive directories or symlink/junction targets.
- `removeOrphanLedgerIds`: only for orphan groups; after that group's selected file cleanup completed without failure/skip (or no files were selected); validate the ledger directory strictly under rewind root and still orphan. Use safe recursive delete only on that exact ledger directory. Failure reported per-ledger.
- Append result to durable history before returning. Response: `{ok:true,result}` (individual operation failures are inside result). Result: `{id,at,durationMs,status:'completed'|'partial'|'failed',counts:{purgeSessions,cleanedFiles,skippedFiles,failedFiles,freedBytes,removedLedgers,failedLedgers},sessions:[{sessionId,title,status:'purged'|'failed'|'orphan',error?}],items:[{sessionId,path,name,status:'removed'|'skipped'|'failed',reason?,error?}],ledgers:[{sessionId,status:'removed'|'skipped'|'failed',error?}],warnings:[string]}`.
- If all requested effects completed with zero skipped/failed: completed; some failed/skipped: partial; nothing succeeded/planned failing: failed. `ok:true` means request executed, not that every file was deleted. Audit write failure is reported (`historyWarning`) without pretending deletions didn't happen.

## GET /archived-sessions/cleanup/history
Returns `{ok:true, items:[...]}`, newest first, durable bounded local history (cap 100). Each item is the result object above. Corrupt/missing history returns empty items + `warning` if unreadable, doesn't break cleanup.

## POST /archived-sessions/cleanup/reveal (v4.1.0)
Request: `{path:string}`. Read-only helper that opens the containing folder in the system file manager. The request path is only an allowlist lookup key: it must be absolute, contain no NUL and be at most 4096 characters, and must match (Windows case-insensitively) a file path already stored in a non-expired in-memory scan or in durable cleanup history. The saved path from that record, never a command or arbitrary request path, is passed to the OS opener. Returns `{ok:true, path, folder, selected}`; `selected` is true when Windows Explorer or macOS Finder was asked to select an existing file. Invalid input → 400 `DSM_CLEANUP_INVALID`; not allowlisted/scan expired → 409 `DSM_CLEANUP_REVEAL_UNKNOWN`; parent folder missing → 409 `DSM_CLEANUP_REVEAL_FOLDER_MISSING`; launch/access failure → 500 `DSM_CLEANUP_REVEAL_FAILED`. The button never selects a row or changes any cleanup state.

## Legacy compatibility / safety hotfix
- Keep `/trash/purge`, `/trash/purge-many`, `/trash/artifacts` response shapes and tests passing. Old purge routes may keep behavior, but `runArtifactCleanup` must re-lstat/re-hash each target immediately before unlink, not rely on an analysis done before the purge. Auto-retention cleanup never touches workspace files.
- Do not change stable state dirs default env names; history can live under STATE_DIR (new file) with a test env override.
- New module boundary is up to backend. Suggested: `src/cleanup-center.js` pure inventory/plan helpers + integration in `src/index.js`; export a factory/service for direct unit tests. Frontend imports nothing from backend.
