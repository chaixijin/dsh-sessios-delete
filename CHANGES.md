# 更新日志

## 4.2.0 — npm 发布版与插件详情

- 为 `dsh-sessions-delete@4.2.0` 准备 npm 发布元数据，通过 `engines.dsh` 声明需要 DSH `^0.3.0-rc.4`。npm 4.2.0 尚未发布（registry 发布仍被 2FA 校验阻挡）；当前可用自托管的格式 1 发现索引安装，索引把该版本固定到 Git 提交 `46de4ae`。
- 发布 DSH 格式 1 发现索引 `docs/market/index.json`（由 GitHub Pages 提供 HTTPS），含中英标题和描述；已由 DSH 0.3.0-rc.4 自带的 `parseMarketIndex` 校验。README 补充发现页安装步骤和当前 npm 状态。
- 添加中英本地化标题和描述（`locale/en.json`、`locale/zh.json`）、原创 36×36 透明图标 `icon.svg`、以及 640×300 文字无关的功能详情图 `docs/preview.svg`；DSH 插件详情通过 `meta.detail` 显示对应文档。
- `package.json` 补充 `exports` 的 `./icon` 与 `./locale/*.json`，把图标、本地化、详情文档收入发布包，并补全 author、homepage、bugs 和 publishConfig。
- 修复 CI 中 host bundle id 仍断言旧名 `dsh-sessios-delete` 的检查，改为 `dsh-sessions-delete`。
- 三个旧索引测试在 Windows 上不再断言 `stat.mode` 等于 POSIX `0600`；Linux CI 继续检查。生产写入路径仍使用 `mode: 0o600`。

## 4.1.1 — 导航移到顶部

- 清理中心的总览、会话、回收站、无主文件、清理记录改为内容区上方的横向导航，不再占用左侧列，把宽度还给工作区。窗口变窄时可横向滚动，当前页高亮、键盘操作和回收站角标保留。
- 清理流程与「打开所在文件夹」的入口和行为不变。

## 4.1.0 — 打开所在文件夹

- 无主文件列表、永久删除的残留文件选择框、计划复核、执行结果和清理记录里，文件项都新增「打开所在文件夹」。Windows 用 Explorer 选中文件，macOS 用 Finder 显示文件；文件已不存在时只打开仍存在的父目录。
- 新增 `POST /archived-sessions/cleanup/reveal`：只接受当前有效扫描或本地清理记录里出现过的文件，操作系统启动器拿到的始终是服务端清单中保存的路径，不执行客户端传来的命令。打开文件夹是只读操作，不会勾选文件、改变计划或删除任何内容。

## 4.0.0 — 会话清理中心

- 重做设置页：全新工具箱风格外壳与五项导航（总览、会话、回收站、无主文件、清理记录）；旧会话管理能力保留。
- 新增统一清理库存：扫描回收站会话和没有对应会话日志的 rewind 账本，按项目展示有账本证据的新建文件。
- 新增只读扫描与短期清理计划接口；执行前重新扫描并整批校验，再逐文件立即 lstat / realpath / SHA-256 复核后 unlink。
- 支持显式选择未改动或需复核文件；默认不选择文件，批量选择只选 safe，复核项需二次确认，单次最多 500 个文件。
- 支持在无主文件组清理成功后显式移除该组账本；默认不移除，失败或跳过时保留。
- 新增本地清理记录（最新在前，最多 100 条），记录会话、文件、账本、释放空间及跳过/失败原因；界面可展开并导出 JSON。
- 旧版 `/trash/purge`、`/trash/purge-many` 的显式 `cleanup` 参数保持兼容，但每次 unlink 前也强制复核目标；自动到期清理仍只删会话日志。
- 包名、插件 id 修正为 `dsh-sessions-delete`；仓库地址保留 `chaixijin/dsh-sessios-delete`。旧状态目录与环境变量名继续沿用。

## 3.10.0-fork.1

- 基于 [TOBYCAI/dsh-sessions-manager](https://github.com/TOBYCAI/dsh-sessions-manager) v3.9.8（MIT）复刻。
- 首次在彻底删除弹窗加入 rewind 账本只读预览和显式勾选清理新建文件；默认不清理。

---

上游版权与许可见 [LICENSE](./LICENSE)。本分支不隶属于 TOBYCAI 或 DSH 官方。
