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

现有的 OpenAI 渠道也可以直接用，前提是对方网关提供 `POST /v1/systemone`，然后把 `decision-model` 加进渠道的模型列表。

## 模型与接口

| 厂商 | 模型 | 厂商文档 |
| --- | --- | --- |
| 阿里云百炼 | `decision-model` | [决策模型 API](https://help.aliyun.com/zh/model-studio/decision-model-api) |

客户端调用 `POST /v1/systemone`。厂商自己的字段会原样透传，限制以厂商为准，返回的也是厂商的响应。只有[图片](#图片)会做转换。

TypeSafe 的 Jev 模型由 TypeSafe 插件提供，两个插件可以共用这个路径。

## 图片

所有问题都要看的图片放在顶层字段，`image`、`images`、`input_reference` 都可以。值可以是 URL、data URL 或 Base64 字符串，也可以是 `{"url": "..."}` 这样的对象；每个字段都可以传数组。

```json
{"model": "decision-model", "state": "请看图片。", "image": "https://example.com/dog.jpg", "questions": {"dog": {"type": "noul", "instructions": "图里有狗吗？"}}}
```

只给某个问题看的图片放在 `assets`，写法与 Jev 相同：键是引用名，写在 `state`、`instructions` 或 `criteria` 里。图片内容用 `data_base64` 或 `url` 传。也支持 Jev 的 multipart 上传：JSON 放在 `request` 字段，文件由 `assets` 里的 `part` 指定。`assets` 和顶层图片字段不能同时用。

如果有图片只在句子中间被引用，插件会把句子在引用处拆开，因为百炼只识别整个字符串等于引用名的写法。`decision-model` 不支持 Jev 的 `box` 问题。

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

- multipart 请求发给厂商时，JSON 成员会按名称排序。如果 `state` 或选项的顺序有影响，请用 Base64 或 URL 传图。
- 请求是同步的，之后没有可查询的任务，网关也不保存结果。
- 插件和内置的阿里插件认领同一个渠道类型，所以网关需要支持多个插件声明同一渠道类型。
