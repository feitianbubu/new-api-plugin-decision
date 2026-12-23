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

### Migration

- 给用户启用 `decision-model` 前，先为它设置价格。
