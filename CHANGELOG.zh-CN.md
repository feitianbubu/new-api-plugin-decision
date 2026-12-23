---
changelogVersion: 1
plugin: "feitianbubu_decision"
version: "1.0.0"
locale: "zh-CN"
---
# Changelog

## [1.0.0]

### Added

- 通过 `POST /v1/systemone` 调用阿里云百炼的 `decision-model`，可以用现有的阿里渠道，也可以用任务插件渠道。
- 支持用 URL、Base64 或上传文件传图，可以用顶层图片字段，也可以用 Jev 的 `assets` 写法。

### Migration

- 给用户启用 `decision-model` 前，先为它设置价格。
