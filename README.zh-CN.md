---
locale: zh-CN
---
# 决策模型

[English](README.md) | **简体中文**

统一的决策模型接口，采用 System One 格式，支持多家厂商。决策模型针对传入的内容回答结构化问题，返回概率而不是文本。客户端用模型名选择厂商。

## 渠道设置

现有的阿里渠道可以直接用，前提是 API 地址填业务空间专属地址，例如 `https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com`，然后把 `decision-model` 加进渠道的模型列表。公共地址 `https://dashscope.aliyuncs.com` 不提供决策模型，地址留空的渠道也不行。

测试时也可以用试用地址 `https://trial.cn-beijing.maas.aliyuncs.com`，不需要业务空间 ID。它限流较低，也没有 SLA，生产环境请用专属地址。

也可以新建任务插件类型的渠道并绑定本插件。每家厂商建一个渠道，密钥和 API 地址都填该厂商的。

## 模型与接口

| 厂商 | 模型 | 厂商文档 |
| --- | --- | --- |
| 阿里云百炼 | `decision-model` | [决策模型 API](https://help.aliyun.com/zh/model-studio/decision-model-api) |

客户端调用 `POST /v1/systemone`。网关把请求原样发给厂商，所以字段和限制以厂商为准，返回的也是厂商的响应。

TypeSafe 的 Jev 模型由 TypeSafe 插件提供，两个插件可以共用这个路径。

## 计费

价格表只有一个字段：输入 token 单价。网关先按模型的上下文上限预扣，再按厂商返回的 `usage.input_tokens` 结算。厂商没有返回用量时，按预扣收费。

## 示例

```bash
curl https://gateway.example.com/v1/systemone \
  -H "Authorization: Bearer sk-..." \
  -H "Content-Type: application/json" \
  -d '{"model": "decision-model", "state": "我被重复扣款了。", "questions": {"billing": {"type": "noul", "instructions": "是否与账单有关？"}}}'
```

## 限制

- 请求是同步的，之后没有可查询的任务，网关也不保存结果。
- 插件和内置的阿里插件认领同一个渠道类型，所以网关需要支持多个插件声明同一渠道类型。
