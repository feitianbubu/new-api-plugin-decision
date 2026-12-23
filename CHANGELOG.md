---
changelogVersion: 1
plugin: "feitianbubu_decision"
version: "1.0.0"
locale: "en"
translations:
  zh-CN: CHANGELOG.zh-CN.md
---
# Changelog

## [1.0.0]

### Added

- Call the Alibaba Bailian `decision-model` through `POST /v1/systemone`, on an existing Alibaba channel or a Task Plugin channel.
- Send images by URL, Base64 or file upload, with top-level image fields or Jev's `assets`.

### Migration

- Set a price for `decision-model` before you enable it for users.
