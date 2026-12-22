# 会话清理中心 v4 — 设计稿

> 状态：已由用户 m01010 授权按此方向自主完成。实现基线：dsh-sessions-manager v3.9.8 的 MIT 分支（当前工作树 3.10.0-fork.1）。

## 1. 目标

把「会话管理」从一张加了许多控件的长列表，重做成面向『会话很多、需要定期清理』的 **会话清理中心**。除了删除会话，还要把删除后遗留的工作区文件找出来：

- 回收站中的会话：会话日志还在回收站，可恢复或彻底删除；其 rewind 快照账本可列出这次会话新建的文件。
- 无主账本：会话日志已经不存在（例如之前彻底删除时没选文件），但 `~/.dsh/rewind-snapshots/<sessionId>` 还在。用投影缓存恢复原会话标题与 cwd，列出其中仍留在工作区的新建文件。
- 批量清理计划：把多个会话 / 无主账本的文件候选合并成一份计划，按项目分组，搜索、筛选、排序，显式勾选，再做一次服务端复核后执行。

### 非目标 / 安全红线

- 激进的是信息架构和交互，不是删除策略。工作区文件默认不勾选、不自动删；自动保留期清理永不触碰工作区文件。
- 不凭文件时间、名字、目录名猜孤儿。只展示有 rewind 账本证据的文件。找不到证据的文件不在本功能范围。
- 只 unlink 普通文件，不递归删目录，不跟随符号链接 / junction。
- 任何路径必须在账本记录的工作区 cwd 内；任一其它账本仍引用该路径则标记为共享并保护。
- 所选文件哈希与扫描时不一致、候选不再允许、路径越界等，服务端在删除任何会话或文件之前整批复核失败，返回 409 stale，让用户重新预览。
- 所有会改动数据的操作仍需点击明确的确认按钮。

## 2. 信息架构与视觉

设置页入口仍是一个 `settings.section`，改用自有外壳，最大宽度约 1060px，取代上游 800px 长面板的观感。

页头：小号『DSH 本地工具』眉题 + 「会话清理中心」标题 + 一句状态说明；右侧是版本章和『重新扫描』。下方是**左侧导航栏 + 右侧工作区**（<=760px 折成顶部可横向滚动的导航）。

导航共五项：

1. **总览** — 默认页。大号可回收空间数字、状态卡、回收站/无主账本/最近清理入口、按项目占用条、安全说明。
2. **会话** — 保留并重设样式的完整会话管理工作台（搜索/筛选/标签/归档/移动/收藏/导出/存储等现有能力不能丢）。
3. **回收站** — 已删除待处理会话的卡片或紧凑行，可恢复；彻底删除走新清理流程，显示可清理文件数量与大小。
4. **无主文件** — 孤儿账本的证据清单和批量清理计划。含搜索、按项目/风险/类型筛选、按大小等排序、只看可清理；按会话分组展示文件路径、来源、大小、最后快照、风险原因。
5. **清理记录** — 本地留存的操作历史：时间、删了哪些会话/文件、释放空间、跳过和失败原因；可展开、可导出 JSON。

视觉：自制『工具箱 / 操作台』语言，而不是上游圆角卡片的简单换色。用 DSH 既有主题令牌保证明暗主题正常；以青绿色作安全强调、琥珀色作待复核、红橙色只给危险操作。大数字用等宽数字，卡片有清晰层级，留白更克制，列表行密度适合批量操作。按钮有悬停/焦点/禁用态；支持 reduced-motion；键盘可操作，focus-visible 清晰。

### 无主文件页交互

- 进入时显示最近扫描结果；顶部可『重新扫描』。扫描耗时显示进度/骨架；错误有重试。
- 汇总头：可清理文件数、预计释放量、已选数/已选大小（吸底操作条）。
- 文件风险：`safe / unchanged`（未改动，可勾）、`review / changed|last-step|baseline-unavailable`（需复核，可勾但绝不默认批量选）、`protected`（共享/越界/非普通文件/无工作区/不可读，不可勾）、`gone`（已不存在，不可勾）。
- 会话分组头可勾选该组所有 safe 文件；顶部『选择全部未改动』只作用于当前筛选结果。最多 500 个文件。搜索路径/文件名/会话标题；筛选工作区、风险、扩展名；排序大小降序/文件名/最近快照。
- 点击『生成清理计划』打开确认层：按项目列出已选文件与会话，显示合计；可勾选『同时移除这些无主账本』（默认关，必须显式）；再次确认才调用 apply。取消/ESC 不触发展开新请求；提交中禁止重复点击/关闭伪装取消。
- 清理结果就地显示成功/跳过/失败/释放空间，并可跳到清理记录。

### 回收站页交互

- 沿用原有恢复/彻底删除能力；彻底删除会话的确认层继续显示该会话的候选文件，默认全部不选，安全批量选择只选 safe。
- 会话批量彻底删除也走统一计划确认与审计记录。

## 3. 后端接口与数据

全部挂在既有 `/archived-sessions/` 路由下，沿用 `json(res, value)` 与 `{ok:false,code,error}` 错误体。

### POST /archived-sessions/cleanup/scan

请求体可空或 `{ refresh: true }`。只读，不修改工作区或回收站。

返回统一库存：`{ ok, generatedAt, durationMs, available, summary:{sessionCount,trashCount,orphanCount,liveLedgerCount,ledgerCount,candidateFiles,candidateBytes,safeFiles,safeBytes}, groups:[...], warnings }`。

每个 group：`{ sessionId,title,cwd,status:'trash'|'orphan',deletedAt?,ledgerPresent,counts:{safe,review,protected,gone},files:[...] }`。行沿用现有 analyzer 字段（path/name/tier/reason/allowed/sizeNow/sha256/sharedWith 等），并带明确的返回值。

扫描集合：回收站 store.items（含级联子项）按原逻辑；再遍历 rewind 账本中不在 live persistence 且不在 trash 的 sessionId 作为 orphan，cwd/title 从 `~/.dsh/storages/session_projcache/sessions/<sid>.json` 恢复（可用 `DSH_HOME`/测试覆盖）。缺 cwd 的 orphan 仍然展示行但全部 protected/no-workspace，不猜工作区。

### POST /archived-sessions/cleanup/apply

统一批量清理入口。body 形态由实现与测试固定，至少包含：所选组（`sessionId, status`）、每个组选中的 `{path,sha256}`、是否彻底删除回收站会话、是否在文件清理后移除无主账本（显式布尔）。

1. 重读所有状态与重新扫描。验证每个组的归属/status、每个文件 allowed、hash、分类仍一样；所有验证在第一次删除之前完成。任一失败 → 409 `DSM_CLEANUP_PLAN_STALE`，不删任何东西。
2. 对回收站会话调用既有唯一彻底删除收口（含级联与 tombstone）。orphan 无会话可删。
3. 会话删除成功后按已校验路径逐项再次核对并 unlink；记录 removed/skipped/failed。回收站会话删除失败则不动它的文件。
4. 只有明确要求的 orphan 账本，在该组所有已选文件成功处理后才移除账本目录（路径必须严格是 rewindRoot/<安全sessionId> 且不再有 live 会话）。账本移除失败须如实记入结果。
5. 追加清理记录。返回每个组的执行结果与文件明细；不把所有失败伪装成成功。

### GET /archived-sessions/cleanup/history

返回 `{ok:true, items:[...]}`，最新在前；本地上限 100 条。每条含 id/time/durationMs/触发方式、会话明细、文件路径与结果、释放字节、计数与错误。写入串行、原子替换。历史文件放在现有状态目录（可测试覆盖）。读取损坏历史应降级为空并告警，不影响清理事务。

### 兼容

旧 `/trash/purge`、`/trash/purge-many`、`/trash/artifacts` 保持兼容，已有测试必须通过。新的 UI 主要用新接口；若旧路由操作补写历史，不得改变旧响应形状。自动 retention cleanup 永远不传 cleanup。

## 4. 前端接入方式（约束实现）

- 保留现有 5400 行 SessionPanel 的数据加载和操作函数，不重写已验证的移动/标签/归档逻辑。新外壳可以放在同一组件 render 层，也可抽到独立模块；避免跨文件循环依赖。
- 新的「会话」视图复用现有列表与操作；「回收站」视图复用现有回收数据与恢复操作，但使用新壳和新确认层。拆分或隐藏旧头部的品牌字，不留下两套设置页。
- 新面板自己的状态（view, inventory, inventoryBusy/Error, filters, selection, plan, result, history）独立；不要触碰侧栏 DOM augment 逻辑。
- API 失败显示可读中文错误并可重试；清理成功后刷新 sessions/trash/scan/history，不依赖乐观地当成成功。

## 5. 命名、兼容与发布

- npm 包名与插件 id 改为正确拼写 `dsh-sessions-delete`；版本 `4.0.0`。仓库 URL 保留现有拼写 `chaixijin/dsh-sessios-delete`。
- 运行时状态/回收站旧目录名保留兼容，不迁移、不丢回收站；说明中注明历史路径。环境变量旧名继续有效。
- 重写中英文 README 介绍 v4；保留 MIT 原版权和派生声明，新增 CHANGES.md。构建 `npm run build` 生成 lib。
- 发布准备：npm pack --dry-run / tarball 检查，通过后如本机仍未登录 npm，则明确告知用户需要登录/2FA，不请求 token。可先推送 GitHub main。

## 6. 验收

- 后端新增单测覆盖：孤儿分类与投影元数据、共享保护、缺 cwd、stale 零删除、跨组预检、成功后的文件删除与历史、显式 ledger 移除与失败、无权限/无账本不猜。
- 前端逻辑单测覆盖：筛选/分组/排序、只批选 safe、500 上限、确认层 payload、错误文案。
- `npm run build` 成功，build stamp 新版本；当前 DSH 页面加载新前端无 console error（能做浏览器验证就做截图/交互，否则至少验证打包与 API）。
- 全量 `npm test` 与上游已知 Windows mode 失败基线对比，新失败为零。
- 本地安装新包名并确认运行时 active；保留回退说明和快照。GitHub 推送完成，npm 部分视登录状态。
