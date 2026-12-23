export const meta = {
  apiVersion: 1,
  key: "feitianbubu_decision",
  name: "Decision Models",
  icon: "text:DM",
  description: {
    en: "One System One API for decision models from several vendors (Alibaba Bailian)",
    zh: "统一决策模型接口，采用 System One 格式，支持多家厂商（阿里云百炼）",
  },
  version: "1.0.0",
  author: { name: "feitianbubu", url: "https://github.com/feitianbubu" },
  website: "https://github.com/feitianbubu/new-api-plugin-decision",
  // Alibaba channels serve decision models with the same address and key.
  channelTypes: [17],
  models: ["decision-model"],
  fetchMode: "per_task",
  // Models read state as text, so member order is part of the input.
  requiredCapabilities: ["json-order@1"],
  routes: [{ method: "POST", path: "/v1/systemone", type: "submit", decode: "decodeSystemOne", render: "renderSystemOne", retainResult: false }],
  usageSchema: {
    input_tokens: {
      type: "number",
      unit: "token",
      description: { en: "Input token unit price", zh: "输入 token 单价" },
    },
  },
  usageExamples: [{ label: "decision-model", facts: { input_tokens: 1000 } }],
};

// Every model of meta has an entry. maxInputTokens is the vendor's context limit, reserved until the reply reports usage.
const BACKENDS = {
  // https://help.aliyun.com/zh/model-studio/decision-model-api
  "decision-model": { path: "/compatible-mode/v1/systemone", maxInputTokens: 268288 },
};

function modelOf(ctx) {
  return ctx.upstreamModel || ctx.model;
}

function backendOf(ctx) {
  const model = modelOf(ctx);
  if (!Object.prototype.hasOwnProperty.call(BACKENDS, model)) throw new Error("Unsupported decision model " + model);
  return BACKENDS[model];
}

export function buildSubmitRequest(ctx) {
  return {
    url: ctx.baseUrl.replace(/\/+$/, "") + backendOf(ctx).path,
    method: "POST",
    headers: { Authorization: "Bearer " + ctx.apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: { ...ctx.requestBody, model: modelOf(ctx) },
  };
}

export function parseSubmitResponse(ctx, response) {
  const body = response.body;
  if (!body || !body.answers) throw new Error("The vendor response is missing answers");
  return { taskId: ctx.publicTaskId, taskData: body, immediate: { status: "SUCCESS", progress: "100%" } };
}

export function extractUsage(ctx) {
  if (ctx.usagePurpose === "billing_ratios") return null;
  return { input_tokens: backendOf(ctx).maxInputTokens };
}

export function extractUsageOnComplete(ctx, result, body) {
  const tokens = body && body.usage && body.usage.input_tokens;
  // Throwing keeps the reservation instead of settling at zero.
  if (!Number.isInteger(tokens) || tokens <= 0) throw new Error("The vendor response is missing input token usage");
  return { input_tokens: tokens };
}

export function buildQueryRequest() {
  throw new Error("Decision models complete synchronously and have no task to query");
}

export function parseTaskResult() {
  return { status: "UNKNOWN", reason: "Decision models have no asynchronous tasks" };
}

export const native = {
  decodeSystemOne: function (ctx) {
    if (!ctx.body || ctx.body.kind !== "json") throw new Error("JSON body required");
    const body = ctx.body.value;
    return { kind: "submit", model: body.model, action: "systemone", requestBody: body };
  },
  renderSystemOne: function (ctx, task) {
    return task.data;
  },
  error: function (ctx, error) {
    return { error: { code: error.code, message: error.message } };
  },
};
