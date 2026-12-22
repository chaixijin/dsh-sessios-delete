# 更新日志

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