import type { Provider } from "@toonflow/providers";

type ImageGenerator = NonNullable<Provider["generateImage"]>;
type Context = ThisParameterType<ImageGenerator>;
type MediaInput = NonNullable<Parameters<ImageGenerator>[0]["images"]>[number];

const apiBase = "https://api.kunrouai.com";
const geminiImagePattern = /^gemini-(?!.*(?:veo|omni|tts)).*image/i;
const speechPattern = /voice|tts/i;

function base64Data(input: Exclude<MediaInput, { type: "url" }>) {
  return input.type === "base64" ? input.data : Buffer.from(input.data).toString("base64");
}

function referenceUrl(input: MediaInput) {
  return input.type === "url" ? input.url : "data:" + input.mimeType + ";base64," + base64Data(input);
}

function httpUrl(value: unknown): value is string {
  return typeof value === "string" && /^https?:\/\/\S+$/i.test(value);
}

async function requestApi(context: Context, path: string, body: object) {
  const { config, tool } = context;
  const key = typeof config.apiKey === "string" ? config.apiKey.trim().replace(/^Bearer(?:\s+|$)/i, "").trim() : "";
  if (!key) throw new Error("请先在媒体模型设置中填写坤肉 API Key");
  const response = await tool.fetch(apiBase + path, {
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    method: "POST",
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(10 * 60_000),
  });
  if (!response.ok) {
    const message = tool.errorMessage(await response.text());
    throw new Error(message || "坤肉请求失败（HTTP " + response.status + "）");
  }
  return response;
}

function imageSize(value: string | undefined) {
  const size = value?.trim();
  return size && size !== "auto" ? size.replace(/k$/i, "K") : undefined;
}

// ACT: 这些是 Sunburst 实测比例合格的 1K 请求值，供应商可能调整实际像素宽高。
const gptImage1kSizes = new Map([
  ["16:9", "1536x864"],
  ["1:1", "1024x1024"],
  ["3:2", "1536x1024"],
  ["2:3", "1024x1536"],
  ["3:4", "960x1280"],
  ["5:4", "1280x1024"],
  ["4:5", "1024x1280"],
  ["21:9", "1792x768"],
  ["auto", "auto"],
]);

export default {
  id: "kunrou",
  label: "坤肉",
  version: "1.1.1",
  modelsUrl: "https://api.kunrouai.com/v1/models",
  readme: "支持 OpenAI 和 Gemini 生图。在设置里保存 API Key 后，可获取该 Key 有权限的图片模型。具体参数与参考素材能力以所选模型为准。\n\n官方文档：https://doc.kunrouai.com/",
  rules: [
    { type: "input", field: "apiKey", title: "API Key", value: "", props: { type: "password", showPassword: true, autocomplete: "off" } },
  ],
  modelPatterns: [
    { pattern: "^gpt-image(?:-|$)", defaults: { type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K", "auto"], imageRatios: ["16:9", "1:1", "3:2", "2:3", "3:4", "5:4", "4:5", "21:9", "auto"] } },
    { pattern: "^grok-imagine-image", defaults: { type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K", "auto"], imageRatios: ["16:9", "9:16", "1:1", "3:2", "2:3", "auto"] } },
    { pattern: "^gemini-(?!.*(?:veo|omni|tts)).*image", defaults: { type: "image", mode: ["text", "singleImage", "multiReference"] } },
  ],
  models: [
    { id: "gpt-image-2", label: "GPT Image 2", type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K", "auto"], imageRatios: ["16:9", "1:1", "3:2", "2:3", "3:4", "5:4", "4:5", "21:9", "auto"] },
    { id: "gpt-image-2.5", label: "GPT Image 2.5", type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K", "auto"], imageRatios: ["16:9", "1:1", "3:2", "2:3", "3:4", "5:4", "4:5", "21:9", "auto"] },
    { id: "gpt-image-2.5-sunburst", label: "GPT Image 2.5 Sunburst", type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K", "auto"], imageRatios: ["16:9", "1:1", "3:2", "2:3", "3:4", "5:4", "4:5", "21:9", "auto"] },
    { id: "gpt-image-2.5-flare", label: "GPT Image 2.5 Flare", type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K", "auto"], imageRatios: ["16:9", "1:1", "3:2", "2:3", "3:4", "5:4", "4:5", "21:9", "auto"] },
    { id: "gpt-image-2.6", label: "GPT Image 2.6", type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K", "auto"], imageRatios: ["16:9", "1:1", "3:2", "2:3", "3:4", "5:4", "4:5", "21:9", "auto"] },
    { id: "gpt-image-2.6-sunburst", label: "GPT Image 2.6 Sunburst", type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K", "auto"], imageRatios: ["16:9", "1:1", "3:2", "2:3", "3:4", "5:4", "4:5", "21:9", "auto"] },
    { id: "gpt-image-2.6-flare", label: "GPT Image 2.6 Flare", type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K", "auto"], imageRatios: ["16:9", "1:1", "3:2", "2:3", "3:4", "5:4", "4:5", "21:9", "auto"] },
    { id: "gemini-3-pro-image-preview", label: "Gemini 3 Pro Image", type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K", "4K"], imageRatios: ["1:1", "2:3", "3:2", "4:3", "3:4", "4:5", "5:4", "16:9", "9:16", "21:9"] },
    { id: "gemini-3.1-flash-image-preview", label: "Gemini 3.1 Flash Image", type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["512", "1K", "2K", "4K"], imageRatios: ["1:1", "2:3", "3:2", "4:3", "3:4", "4:5", "5:4", "16:9", "9:16", "21:9", "1:4", "4:1", "1:8", "8:1"] },
  ],
  async generateImage(request) {
    const images = request.images ?? [];
    const size = imageSize(request.size);
    const ratio = request.ratio === "auto" ? undefined : request.ratio;
    if (geminiImagePattern.test(request.model)) {
      const response = await requestApi(this, "/v1beta/models/" + encodeURIComponent(request.model) + ":generateContent", {
        contents: [{ role: "user", parts: [{ text: request.prompt }, ...images.map(image => image.type === "url"
          ? { fileData: { fileUri: image.url } }
          : { inlineData: { mimeType: image.mimeType, data: base64Data(image) } })] }],
        generationConfig: { candidateCount: 1, responseModalities: ["IMAGE"], imageConfig: { aspectRatio: ratio, imageSize: size } },
      });
      const result = await response.json() as { candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[]; error?: unknown };
      const image = result?.candidates?.flatMap(candidate => candidate.content?.parts ?? [])
        .find(part => part.inlineData?.mimeType?.startsWith("image/") && part.inlineData.data)?.inlineData;
      if (image?.data && image.mimeType) return [{ type: "base64", mediaType: "image", data: image.data, mimeType: image.mimeType }];
      throw new Error(this.tool.errorMessage(result?.error) || "坤肉 Gemini 未返回可用图片");
    }

    const operation = images.length ? "edits" : "generations";
    const usePixelSize = /^gpt-image(?:-|$)/i.test(request.model) && size === "1K";
    const pixelSize = usePixelSize ? gptImage1kSizes.get(ratio ?? "auto") : undefined;
    if (usePixelSize && !pixelSize) throw new Error("坤肉 GPT Image 1K 不支持所选比例，请重新选择");
    const resolution = !usePixelSize && size && /^[0-9]+K$/.test(size) ? size : undefined;
    const response = await requestApi(this, "/v1/images/" + operation, {
      model: request.model, prompt: request.prompt, n: 1, ratio: usePixelSize ? undefined : ratio, resolution, size: pixelSize ?? (resolution ? undefined : size), quality: request.quality,
      response_format: "url", output_format: "png",
      images: images.length ? images.map(referenceUrl) : undefined,
    });
    const result = await response.json() as { data?: { url?: unknown; b64_json?: unknown }[]; error?: unknown };
    const image = Array.isArray(result?.data) ? result.data[0] : undefined;
    if (httpUrl(image?.url)) return [{ type: "url", mediaType: "image", url: image.url }];
    if (typeof image?.b64_json === "string" && image.b64_json.trim()) {
      return [{ type: "base64", mediaType: "image", data: image.b64_json, mimeType: "image/png" }];
    }
    throw new Error(this.tool.errorMessage(result?.error) || "坤肉未返回可用图片");
  },
  async generateAudio(request) {
    const speech = speechPattern.test(request.model);
    const content = (speech ? request.text || request.prompt : request.prompt || request.text)?.trim();
    if (!content) throw new Error(speech ? "请输入需要朗读的文本" : "请输入音乐描述");
    const { instrumental, songLyrics, targetDuration, bpm, audioFormat } = request.other ?? {};
    const format = audioFormat ?? request.format;
    const images = speech ? [] : (request.images ?? []).map(image => {
      if (image.type !== "url" && (image.type === "base64" ? Buffer.byteLength(image.data, "base64") : image.data.byteLength) > 5 * 1024 * 1024) {
        throw new Error("坤肉音乐参考图单张不能超过 5 MiB");
      }
      return referenceUrl(image);
    });
    const response = await requestApi(this, "/v1/chat/completions", {
      model: request.model, messages: [{ role: "user", content }], n: 1, stream: false,
      audio_format: format === "mp3" || format === "wav" || (!speech && format === "m4a") ? format : undefined,
      ...(!speech ? {
        instrumental: instrumental === true,
        lyrics: instrumental !== true && typeof songLyrics === "string" ? songLyrics.trim() || undefined : undefined,
        duration: typeof targetDuration === "number" && Number.isInteger(targetDuration) && targetDuration > 0 ? targetDuration : undefined,
        bpm: typeof bpm === "number" && Number.isInteger(bpm) && bpm > 0 ? bpm : undefined,
        reference_images: images.length ? images : undefined,
      } : {}),
    });
    const mimeType = response.headers.get("content-type")?.split(";")[0];
    if (mimeType?.startsWith("audio/")) {
      const data = new Uint8Array(await response.arrayBuffer());
      if (data.byteLength) return [{ type: "binary", mediaType: "audio", data, mimeType }];
      throw new Error("坤肉未返回可用音频");
    }
    const result = await response.json() as {
      data?: { url?: unknown; mime_type?: string }[];
      choices?: { message?: { content?: unknown } }[];
      error?: unknown;
    };
    const audio = Array.isArray(result?.data) ? result.data.find(item => httpUrl(item?.url)) : undefined;
    if (httpUrl(audio?.url)) return [{ type: "url", mediaType: "audio", url: audio.url, mimeType: audio.mime_type }];
    const message = result?.choices?.[0]?.message?.content;
    const url = typeof message === "string" ? /\]\((https?:\/\/[^)\s]+)\)/i.exec(message)?.[1] ?? message.trim() : undefined;
    if (httpUrl(url)) return [{ type: "url", mediaType: "audio", url }];
    throw new Error(this.tool.errorMessage(result?.error) || "坤肉未返回可用音频");
  },
} satisfies Provider;
