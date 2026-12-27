export const meta = {
  apiVersion: 1,
  key: "feitianbubu_decision",
  name: "Decision",
  icon: "text:D",
  description: {
    en: "One System One API for decision models from several vendors (Alibaba Bailian)",
    zh: "统一决策模型接口，采用 System One 格式，支持多家厂商（阿里云百炼）",
  },
  version: "1.1.0",
  author: { name: "feitianbubu", url: "https://github.com/feitianbubu" },
  website: "https://github.com/feitianbubu/new-api-plugin-decision",
  // Alibaba channels serve decision models with the same address and key; an OpenAI channel reaches a gateway that serves this route.
  channelTypes: [17, 1],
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
  "decision-model": { path: "/compatible-mode/v1/systemone", maxInputTokens: 268288, body: bailianBody },
};

function modelOf(ctx) {
  return ctx.upstreamModel || ctx.model;
}

function backendOf(ctx) {
  // A gateway may know the model by another name, mapped on the channel.
  const model = [ctx.upstreamModel, ctx.model].find((name) => Object.prototype.hasOwnProperty.call(BACKENDS, name));
  if (!model) throw new Error("Unsupported decision model " + modelOf(ctx));
  return BACKENDS[model];
}

// An image is a URL, a data URL, raw Base64, a vendor image object, or an object holding any of them in image_url.
function toImage(value) {
  if (typeof value === "string") return /^(https?:|data:)/i.test(value.trim()) ? { url: value.trim() } : { data_base64: value.trim() };
  if (!value || typeof value !== "object") return value;
  if (value.image_url) return toImage(value.image_url);
  // detail belongs to the OpenAI form, Bailian rejects it.
  const { detail, ...image } = value;
  return image;
}

function mapStrings(value, fn) {
  if (typeof value === "string") return fn(value);
  if (Array.isArray(value)) return value.map((item) => mapStrings(item, fn));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, mapStrings(item, fn)]));
}

// Applies fn to the strings that may reference an asset.
function mapContent(body, fn) {
  const questions = Object.entries(body.questions || {}).map(([id, question]) => {
    if (!question || typeof question !== "object") return [id, question];
    const mapped = { ...question };
    for (const key of ["instructions", "criteria"]) if (key in question) mapped[key] = mapStrings(question[key], fn);
    return [id, mapped];
  });
  return { ...body, state: mapStrings(body.state, fn), questions: Object.fromEntries(questions) };
}

// Jev also finds references inside a sentence, Bailian only as a whole string, so sentences become arrays split at the references.
// Bailian rejects an asset without a whole-string reference, so a request that is valid there is left as it is.
function splitReferences(body) {
  const ids = Object.keys(body.assets).filter(Boolean);
  const whole = new Set();
  mapContent(body, (text) => {
    whole.add(text);
    return text;
  });
  if (ids.every((id) => whole.has(id))) return body;
  const escaped = ids.sort((a, b) => b.length - a.length).map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp("(" + escaped.join("|") + ")");
  return mapContent(body, (text) => {
    const parts = text.split(pattern).filter(Boolean);
    return parts.length > 1 ? parts : text;
  });
}

// Accepts the common names for an image field and Jev's assets next to Bailian's own fields.
function bailianBody(requestBody) {
  const { image, images, input_reference, image_url, ...body } = requestBody;
  const list = [image, images, input_reference, image_url].flat().filter(Boolean).map(toImage);
  if (list.length) body.images = list;
  if (!body.assets || typeof body.assets !== "object") return body;
  body.assets = Object.fromEntries(Object.entries(body.assets).map(([id, asset]) => [id, { type: "image", ...toImage(asset) }]));
  return splitReferences(body);
}

export function buildSubmitRequest(ctx) {
  const backend = backendOf(ctx);
  return {
    // The context does not carry the channel type, so the address tells the vendor from a gateway.
    url: ctx.baseUrl.replace(/\/+$/, "") + (/aliyuncs\.com/i.test(ctx.baseUrl) ? backend.path : "/v1/systemone"),
    method: "POST",
    headers: { Authorization: "Bearer " + ctx.apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: { ...backend.body(ctx.requestBody), model: modelOf(ctx) },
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

// Jev's multipart form: the JSON is in the field "request", and an asset names its file in "part".
function multipartBody({ fields, files }) {
  if (!fields.request) throw new Error('A multipart request needs its JSON in the field "request"');
  const body = JSON.parse(fields.request[0]);
  for (const asset of Object.values(body.assets || {})) {
    if (!asset || !asset.part) continue;
    const file = files.find((item) => item.field === asset.part);
    if (!file) throw new Error("Missing image part " + asset.part);
    delete asset.part;
    asset.data_base64 = { __fileRef: file.ref, encoding: "base64" };
  }
  return body;
}

export const native = {
  decodeSystemOne: function (ctx) {
    const kind = ctx.body && ctx.body.kind;
    if (kind !== "json" && kind !== "multipart") throw new Error("JSON or multipart body required");
    const body = kind === "json" ? ctx.body.value : multipartBody(ctx.body);
    return { kind: "submit", model: body.model, action: "systemone", requestBody: body };
  },
  renderSystemOne: function (ctx, task) {
    return task.data;
  },
  error: function (ctx, error) {
    return { error: { code: error.code, message: error.message } };
  },
};
