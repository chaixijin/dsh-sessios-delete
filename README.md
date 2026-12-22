# dsh-sessions-delete · 会话清理中心

> 中文 | [English](./README.en.md) | [更新日志](./CHANGES.md)

DeepSeek Harness（DSH）的会话清理插件：把回收站、无主账本和会话期间新建的工作区文件放在同一个清理中心里。**扫描和计划只读；默认不清理任何工作区文件；只有你明确勾选并确认后才会执行。**

> 基于 [TOBYCAI/dsh-sessions-manager](https://github.com/TOBYCAI/dsh-sessions-manager) v3.9.8 的 MIT 分支，不是上游官方发行版。仓库地址保留拼写 `chaixijin/dsh-sessios-delete`；npm 包名与插件 id 为 `dsh-sessions-delete`。

![会话清理中心功能示意图：核实候选文件并打开所在文件夹](./docs/preview.svg)

## 它能做什么

打开 **设置 → 会话管理**，会看到全新的「会话清理中心」，而不是原来的单页列表：

| 工作区 | 用途 |
|---|---|
| **总览** | 最近一次扫描的候选文件和字节数、未改动 / 有变化 / 受保护的分布、回收站和无主账本入口、最近清理记录。 |
| **会话** | 保留原有会话管理：搜索、筛选、归档、恢复、跨工作区移动、标签、星标、子代理/旁支血缘、空白会话清理、保存筛选、存储占用、自动归档。 |
| **回收站** | 恢复软删除的会话；永久删除前改为先生成可审阅的清理计划，再显式确认。可逐个或整批处理。 |
| **无主文件** | 展示没有对应会话日志、但 `rewind-snapshots` 账本仍在的组；可按文件名、路径、标题或 ID 搜索，按工作区 / 风险 / 类型筛选和排序。只有有证据且可清理的普通文件能勾选。 |
| **清理记录** | 读取服务端持久化的真实结果：会话、文件、账本、释放字节数、跳过和失败原因；可展开、刷新、导出 JSON。 |

无主文件列表、永久删除时选择残留文件、计划复核、执行结果和清理记录里的文件项，都带有 **打开所在文件夹** 按钮。它会在系统文件管理器里显示文件（Windows 下用 Explorer 选中；文件已不存在时只打开仍存在的父目录），方便清理前核对真实文件。这个操作只读，不会勾选文件、改变计划或删除内容；只允许打开当前扫描或清理记录里出现过的路径。

## 安全边界

1. **默认不选文件。** 只删会话日志时，行为和普通彻底删除一致。没有「总是连同文件删除」的配置。自动到期清理仍然只删会话日志。
2. **先扫描，再计划，最后确认。** `scan` 和 `plan` 只读。计划是短时有效、只能执行一次的能力凭证；执行前服务端重新扫描并验证整个计划，任何不符就返回 409，第一次删除前不产生副作用。
3. **只有未改动文件可以批量选中。** 「选择全部未改动」不会选中有变化的项；有变化 / 基线不足的 review 项必须逐个勾选，执行前还要额外勾选明确确认。一次最多 500 个文件。
4. **受保护的项不可选。** 包括会话开始前已存在、被其他会话账本也引用、工作区未知、路径越出 `cwd`、经目录链接 / junction 逃出、不是普通文件或无法读取的路径。
5. **删除文件前逐项复核。** 校验词法路径与真实路径都在工作区内、`lstat` 是普通文件、SHA-256 未变，并在 `unlink` 前再次检查 size / mtime / inode。它只删除单个文件，不递归清目录、不跟随文件符号链接。
6. **先会话，后文件。** 回收站清理先执行原有的会话彻底删除；只有该会话确实删除成功，才会处理它选中的工作区文件。若文件随后被跳过或删除失败，会话不会恢复，结果会如实显示为部分完成 / 失败并给出原因。
7. **无主账本必须显式要求才移除。** 默认保留。只有该无主组选中的文件全部清理成功（或该组没选文件）才会移除账本；账本目录删除前会再次确认它仍是直接位于 rewind 根目录下的非链接目录。
8. **结果不确定不会说成已取消。** 网络中断或 5xx 时，界面提示去「清理记录」核实，不会自动重试删除。执行后的成功 / 跳过 / 失败以及历史写入失败都以服务端结果为准。

## 怎么清理无主文件

「无主」是指：DSH 的会话日志和回收站索引里已经找不到该会话，但 `rewind-snapshots` 下还留着它的账本。常见于以前直接删过会话日志、但未清账本。

1. 进入 **无主文件**，查看服务端证据和按会话分组的文件。标题和工作区只取自 DSH 的投影缓存；拿不到就显示为未知并保护相关文件，不从路径猜。
2. 用搜索、工作区、风险、类型和排序缩小范围，核对完整路径。可以逐项勾选，或只批量加入 **未改动** 项。
3. 点生成计划；确认框会列出文件、会话和合计。若选了有变化的文件，必须勾上单独的确认项。可另外勾选「同时移除这些无主账本」，默认不勾。
4. 点确认后服务端才执行。完成后查看真实结果，必要时到 **清理记录** 核实或导出。

### 三类证据

依据是 DSH 的 `rewind-snapshots` 账本（默认 `~/.dsh/rewind-snapshots`，Windows 为 `%USERPROFILE%\.dsh\rewind-snapshots`；支持 `DSH_HOME`，可用 `DSH_SESSIONS_MANAGER_REWIND_DIR` 覆盖）。账本缺失、损坏或没有记录时，插件不会从工具调用日志猜文件。

| 分类 | 含义 |
|---|---|
| **未改动 · 可清理** | 首条账本记录显示文件原先不存在，当前存在且是工作区内的普通文件，仅由这个会话的账本引用，当前内容与最后快照一致。 |
| **有变化 · 需确认** | 同样有会话新建证据，但当前内容与最后快照不同、没有内容基线或 blob 读不到。可逐个选择，但需额外确认。 |
| **受保护 / 已不存在** | 原先就存在、多个账本共享、工作区或路径无法确认、越界、非普通文件、读不了，或现在已不存在；不能纳入计划。 |

这里只判断账本记到的单个文件，不推断整个目录归属，也不做跨会话合并清理。

## 安装

需要 DeepSeek Harness `^0.3.0-rc.4`，已在 DSH `0.3.0-rc.4` 上测试。

### 从 npm 安装（推荐）

`dsh-sessions-delete@4.2.0` 已发布到 npm。

```sh
dsh plugin --profile desktop add dsh-sessions-delete@4.2.0
```

Web 版把 `desktop` 换成实际 profile。安装后重启 DSH，进入 **设置 → 会话管理**。如果更新后仍遇到旧 Host 的路由错误（例如打开文件夹返回 405），重启 DSH 并重新扫描。

### 从 DSH 发现页安装

也可以使用自托管的 DSH 格式 1 发现索引。在 DSH 的 **插件** 页展开 **实验性插件**，开启 **自定义插件索引**，然后打开 **已安装** 旁的 **发现**，选择 **添加索引源**，粘贴：

```text
https://chaixijin.github.io/dsh-sessios-delete/market/index.json
```

找到 **会话清理中心**，确认来源是 `chaixijin/dsh-sessios-delete`，再安装 `4.2.0`（npm 来源）。

不要同时启用原 `dsh-sessions-manager` 或此前误拼包名的 3.10 本地分支：路由相同，并共用同一份回收站索引。卸载旧插件不会删除会话或回收站。

```sh
# 按实际装过的旧包卸载；只是卸载，不删会话
dsh plugin --profile desktop remove dsh-sessions-manager
dsh plugin --profile desktop remove dsh-sessios-delete  # 若装过 3.10 本地分支
```

### 本地开发安装

准备改源码时，在仓库执行 `npm install && npm run build`，再用 `dsh plugin --profile desktop add link:/absolute/path/to/dsh-sessios-delete` 安装。不要再同时安装同名的 npm 版，两者是同一个插件 id。

### 兼容与数据位置

- 为兼容旧回收站，继续使用上游路由前缀 `/archived-sessions/*`、旧 `localStorage` 键、状态目录 `~/.dsh/sessions-manager`、回收站目录 `~/.dsh/sessions-manager-trash` 和旧环境变量名（`DSH_SESSIONS_MANAGER_*`）。包名改了，不代表会迁移或丢掉旧数据。
- 清理历史保存在插件状态目录的 `cleanup-history.json`（最新在前、最多 100 条，原子写入）。它和回收站索引分开。
- 软删除只把会话放进回收站索引，日志仍在原目录，所以移入回收站本身不释放磁盘。要回收空间需要彻底删除会话 / 显式清理文件。
- 旧版 `/archived-sessions/trash/artifacts` 只读预览和 `trash/purge`、`trash/purge-many` 的可选 `cleanup` 参数仍兼容；现在每个删除目标也会强制复核。

## 开发与验证

```sh
npm run build   # src → lib（host ESM + browser CJS，带 sourcemap）
npm test        # node --test tests/*.test.js
```

- `src/cleanup-center.js`：扫描、计划 / 执行状态机、重校验、历史；`src/trash-artifacts.js`：只读证据分类和删除目标复核。
- `src/client/cleanup-center.jsx` / `cleanup-center-logic.js`：五工作区外壳和纯逻辑；原 `src/client/index.jsx` 保留会话能力并接入计划流程。
- 接口与页面约定见 [`docs/v4-api-contract.md`](./docs/v4-api-contract.md)、[`docs/v4-cleanup-center-design.md`](./docs/v4-cleanup-center-design.md)。
- 测试覆盖：证据分类（未改动 / 有变化 / 受保护 / 缺失）、共享引用与 junction 逃逸、整批预检 409、计划过期 / 单次使用 / 并发、incomplete 扫描拒绝、逐文件复核、会话删除成功后才删文件、部分成功与账本保留、历史损坏与写入失败、旧有效载荷兼容，以及 UI 选择上限、默认不选、review 确认和历史导出。
- 三个旧索引测试（`move-notices`、`saved-filters`、`tag-index`）原先在 Windows 上会因 `stat.mode` 不反映 POSIX `0600` 而失败；现在 Windows 跳过这几处权限断言，Linux CI 仍检查 0600。
- `locale/en.json`、`locale/zh.json`、`icon.svg` 和 `docs/DETAIL*.md` 是 DSH 插件页的中英标题、描述、图标与详情图元数据；`package.json` 的 `engines.dsh` 声明支持的 DSH 版本。

## 许可与归属

MIT。原项目版权与许可全文见 [LICENSE](./LICENSE)；上游项目结构和继承文档中的署名保留。本次衍生修改见 [CHANGES.md](./CHANGES.md)。
