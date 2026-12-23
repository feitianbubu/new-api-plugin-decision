---
translations:
  zh-CN: README.zh-CN.md
---
# Decision Models

**English** | [简体中文](README.zh-CN.md)

One API for decision models from several vendors, in the System One format. A decision model answers typed questions about the content you send and returns probabilities instead of text. Clients pick the vendor with the model name.

## Channel setup

An existing Alibaba channel works when its API address is the workspace address, for example `https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com`. Add `decision-model` to the channel's models. The shared address `https://dashscope.aliyuncs.com` does not serve decision models, and neither does a channel that leaves the address empty.

For testing, the trial address `https://trial.cn-beijing.maas.aliyuncs.com` also works and needs no workspace ID. It has lower rate limits and no SLA, so use the workspace address in production.

A Task Plugin channel bound to this plugin works too. Use one channel per vendor, with that vendor's API key and API address.

## Models and endpoints

| Vendor | Models | Vendor documentation |
| --- | --- | --- |
| Alibaba Bailian | `decision-model` | [Decision model API](https://help.aliyun.com/zh/model-studio/decision-model-api) |

Clients call `POST /v1/systemone`. The gateway sends the request to the vendor as it is, so the vendor's own fields and limits apply, and returns the vendor's response.

TypeSafe Jev models are served by the TypeSafe plugin, which can share this path.

## Billing

The price table has one field, the input token unit price. The gateway reserves the model's context limit and settles on the `usage.input_tokens` the vendor reports. When the vendor reports none, the reservation is charged.

## Example

```bash
curl https://gateway.example.com/v1/systemone \
  -H "Authorization: Bearer sk-..." \
  -H "Content-Type: application/json" \
  -d '{"model": "decision-model", "state": "I was charged twice.", "questions": {"billing": {"type": "noul", "instructions": "Is this about billing?"}}}'
```

## Limits

- Requests are synchronous. There is no task to query afterwards, and the gateway does not store the answers.
- The plugin claims the Alibaba channel type next to the built-in Alibaba plugin, so the gateway must allow several plugins to declare one channel type.
