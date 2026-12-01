import { z } from "@toonflow/nodes-scaffold/runtime";
import { isNodeOutput } from "@toonflow/nodes-scaffold/values";

const identifier = z.string().min(1).max(100);
export const inputLimit = 60000;
export const assetKinds = [{ value: "character", label: "角色" }, { value: "scene", label: "场景" }, { value: "prop", label: "道具" }] as const;
export const assetSchema = z.object({
  id: identifier,
  kind: z.enum(["character", "scene", "prop"]),
  name: z.string().max(100),
  description: z.string().max(4000),
  source: identifier.optional(),
  sourceHandle: identifier.optional(),
  imageNodeId: z.string().max(100).optional(),
}).refine(asset => !!asset.source === !!asset.sourceHandle, "参考节点与端口必须同时指定");
export const shotSchema = z.object({
  id: identifier,
  duration: z.number().finite().min(1).max(120),
  color: z.string().regex(/^#[\da-fA-F]{6}$/).optional(),
  scene: z.string().max(500).default(""),
  time: z.string().max(200).default(""),
  description: z.string().max(6000),
  shotSize: z.string().max(200),
  lighting: z.string().max(1000),
  dialogue: z.string().max(3000),
  sound: z.string().max(1000),
  movement: z.string().max(1000),
  assetIds: z.array(identifier).max(60),
  imagePrompt: z.string().max(14000),
  videoPrompt: z.string().max(16000),
  promptSource: z.string().max(200000),
  imageNodeId: z.string().max(100).optional(),
  videoNodeId: z.string().max(100).optional(),
});
export const scriptSchema = z.object({
  version: z.literal(1),
  title: z.string().max(200),
  mode: z.enum(["script", "character", "manual"]),
  input: z.string().max(inputLimit),
  style: z.string().max(4000),
  model: z.string().max(1000),
  imageModel: z.string().max(1000),
  videoModel: z.string().max(1000),
  shotCount: z.number().int().min(1).max(60),
  ratio: z.enum(["16:9", "9:16", "1:1", "4:3", "3:4"]),
  step: z.number().int().min(0).max(2),
  assets: z.array(assetSchema).max(60),
  shots: z.array(shotSchema).max(120),
  rawResponse: z.string().max(200000),
}).superRefine((data, ctx) => {
  for (const key of ["assets", "shots"] as const) {
    if (new Set(data[key].map(item => item.id)).size !== data[key].length) ctx.addIssue({ code: "custom", path: [key], message: "编号重复" });
  }
  const ids = new Set(data.assets.map(asset => asset.id));
  data.shots.forEach((shot, index) => {
    if (shot.assetIds.some(id => !ids.has(id))) ctx.addIssue({ code: "custom", path: ["shots", index, "assetIds"], message: "分镜引用的资产不存在" });
  });
});
export type ScriptDocument = z.infer<typeof scriptSchema>;
export type ScriptAsset = z.infer<typeof assetSchema>;
export type ScriptShot = z.infer<typeof shotSchema>;
export type ScriptQualityIssue = { level: "error" | "warning"; message: string; shotId?: string };
export type AssetReference = { source: string; sourceHandle: string; label: string };
export type MediaKind = "image" | "video";

const fieldLabels: Record<string, string> = {
  title: "脚本标题", input: "剧本或创作要求", style: "视觉风格", shotCount: "目标镜头数", ratio: "画幅", assets: "资产", shots: "分镜",
  duration: "时长", scene: "场景", time: "时间", description: "描述", shotSize: "景别", lighting: "光影氛围", dialogue: "对白／旁白", sound: "音效", movement: "运镜与动作",
  imagePrompt: "图片提示词", videoPrompt: "视频提示词", name: "名称", assetIds: "关联资产",
};
// 校验失败时给出可读的位置和原因，不向界面输出校验库的原始 JSON。
export function scriptIssueText(error: z.ZodError) {
  return [...new Set(error.issues.map(issue => {
    const [group, index, field] = issue.path;
    const owner = typeof index !== "number" ? "" : group === "shots" ? "第 " + (index + 1) + " 个镜头" : group === "assets" ? "第 " + (index + 1) + " 项资产" : "";
    if (issue.code === "custom") return (owner ? owner + "：" : "") + issue.message;
    const key = String((owner ? field : group) ?? "");
    const reason = issue.code === "too_big" ? "超出上限 " + issue.maximum : issue.code === "too_small" ? "低于下限 " + issue.minimum : "格式无效";
    return (owner ? owner + "的" : "") + (fieldLabels[key] ?? (key || "内容")) + reason;
  }))].slice(0, 3).join("；");
}

export function assetImage(asset: ScriptAsset, readOutput: (id: string, handle: string) => unknown) {
  const sources = [
    { source: asset.imageNodeId, sourceHandle: "image" },
    { source: asset.source, sourceHandle: asset.sourceHandle },
  ];
  for (const { source, sourceHandle } of sources) {
    if (!source || !sourceHandle) continue;
    const output = readOutput(source, sourceHandle);
    if (isNodeOutput(output) && output.dataType === "IMAGE") return { source, sourceHandle, output };
  }
}

export function assetPrompt(asset: Pick<ScriptAsset, "kind" | "name" | "description">) {
  const label = asset.kind === "character" ? "角色一致性锚点" : asset.kind === "scene" ? "场景一致性锚点" : "道具一致性锚点";
  const rule = asset.kind === "character" ? "保持脸部特征、发型、服装、体型和年龄一致，不自行更换造型"
    : asset.kind === "scene" ? "保持空间布局、建筑结构、材质、主色调和光线方向一致"
      : "保持形状、材质、颜色、尺寸比例和关键细节一致";
  return `${label}「${asset.name.trim() || "未命名资产"}」：${asset.description.trim() || "暂无视觉描述"}。${rule}。`;
}

export function createScript(): ScriptDocument {
  return { version: 1, title: "", mode: "script", input: "", style: "", model: "", imageModel: "", videoModel: "", shotCount: 8, ratio: "16:9", step: 0, assets: [], shots: [], rawResponse: "" };
}
export function createShot(): ScriptShot {
  return { id: crypto.randomUUID(), duration: 5, scene: "", time: "", description: "", shotSize: "中景", lighting: "", dialogue: "", sound: "", movement: "", assetIds: [], imagePrompt: "", videoPrompt: "", promptSource: "" };
}
export function inspectScript(data: ScriptDocument): ScriptQualityIssue[] {
  const issues: ScriptQualityIssue[] = [];
  if (!data.shots.length) return [{ level: "error", message: "还没有分镜，先生成或添加镜头" }];
  const assets = new Map(data.assets.map(asset => [asset.id, asset]));
  const assetUsage = new Set<string>();
  data.assets.forEach(asset => {
    if (!asset.name.trim()) issues.push({ level: "error", message: "有资产缺少名称" });
    if (!asset.description.trim()) issues.push({ level: "error", message: `资产“${asset.name.trim() || "未命名"}”缺少视觉描述` });
    if (data.assets.some(other => other.id !== asset.id && other.name.trim() && other.name.trim() === asset.name.trim())) issues.push({ level: "warning", message: `资产“${asset.name.trim()}”名称重复` });
  });
  data.shots.forEach((shot, index) => {
    const label = `镜头 ${index + 1}`;
    if (!shot.description.trim()) issues.push({ level: "error", message: `${label}缺少画面描述`, shotId: shot.id });
    if (!shot.scene.trim()) issues.push({ level: "warning", message: `${label}未填写场景，连续性检查无法判断`, shotId: shot.id });
    if (!shot.time.trim()) issues.push({ level: "warning", message: `${label}未填写时间`, shotId: shot.id });
    if (!shot.shotSize.trim()) issues.push({ level: "warning", message: `${label}未选择景别`, shotId: shot.id });
    if (shot.duration < 2) issues.push({ level: "warning", message: `${label}时长短于 2 秒，画面和动作可能来不及表达`, shotId: shot.id });
    if (!shot.assetIds.length && data.assets.length) issues.push({ level: "warning", message: `${label}未关联角色、场景或道具资产`, shotId: shot.id });
    shot.assetIds.forEach(id => {
      assetUsage.add(id);
      if (!assets.has(id)) issues.push({ level: "error", message: `${label}引用了不存在的资产`, shotId: shot.id });
    });
    if (shot.dialogue.trim() && !shot.sound.trim()) issues.push({ level: "warning", message: `${label}有对白或旁白，但未填写声音设计`, shotId: shot.id });
    if (shot.imagePrompt || shot.videoPrompt) {
      if (shot.promptSource !== shotSource(shot, data.assets, data.style)) issues.push({ level: "warning", message: `${label}的提示词已过期，需要重新合成`, shotId: shot.id });
      if (!shot.imagePrompt.trim() || !shot.videoPrompt.trim()) issues.push({ level: "warning", message: `${label}只完成了一种媒体提示词`, shotId: shot.id });
    }
    const previous = data.shots[index - 1];
    if (previous && previous.scene.trim() && shot.scene.trim() && previous.scene.trim() !== shot.scene.trim() && !shot.movement.trim()) issues.push({ level: "warning", message: `${label}与上一镜头场景发生变化，建议补充转场或动作承接`, shotId: shot.id });
  });
  data.assets.filter(asset => !assetUsage.has(asset.id)).forEach(asset => issues.push({ level: "warning", message: `资产“${asset.name.trim() || "未命名"}”尚未关联到任何镜头` }));
  return issues;
}
export function shotSource(shot: ScriptShot, assets: ScriptAsset[], style: string) {
  return JSON.stringify([shot.description, shot.scene, shot.time, shot.duration, shot.shotSize, shot.lighting, shot.dialogue, shot.sound, shot.movement, style, assets.filter(asset => shot.assetIds.includes(asset.id)).map(asset => ({ id: asset.id, kind: asset.kind, name: asset.name, description: asset.description }))]);
}
const sourceSchema = z.tuple([z.string(), z.string(), z.string(), z.number(), z.string(), z.string(), z.string(), z.string(), z.string(), z.string(), z.array(z.object({ kind: z.enum(["character", "scene", "prop"]), name: z.string(), description: z.string() }))]);
const legacySourceSchema = z.tuple([z.string(), z.number(), z.string(), z.string(), z.string(), z.string(), z.string(), z.string(), z.array(z.object({ name: z.string(), description: z.string() }))]);
function composeSource(value: unknown) {
  const parsed = sourceSchema.safeParse(value);
  const normalized = parsed.success ? parsed.data : (() => {
    const legacy = legacySourceSchema.parse(value);
    return [legacy[0], "", "", legacy[1], legacy[2], legacy[3], legacy[4], legacy[5], legacy[6], legacy[7], legacy[8].map(asset => ({ ...asset, kind: "prop" as const }))] as z.infer<typeof sourceSchema>;
  })();
  const [description, scene, time, duration, shotSize, lighting, dialogue, sound, movement, style, assets] = normalized;
  const text = [
    style.trim() && "统一视觉风格：" + style.trim(),
    scene.trim() && "场景：" + scene.trim(),
    time.trim() && "时间：" + time.trim(),
    "画面：" + description.trim(),
    shotSize.trim() && "景别：" + shotSize.trim(),
    lighting.trim() && "光影氛围：" + lighting.trim(),
    ...assets.map(asset => parsed.success ? assetPrompt(asset) : asset.name.trim() + "：" + asset.description.trim()),
  ].filter(Boolean).join("\n");
  return {
    imagePrompt: text,
    videoPrompt: [text, "镜头时长：" + duration + " 秒", movement.trim() && "运镜与动作：" + movement.trim(), dialogue.trim() && "对白／旁白：" + dialogue.trim(), sound.trim() && "音效：" + sound.trim()].filter(Boolean).join("\n"),
  };
}
export function composeShot(shot: ScriptShot, assets: ScriptAsset[], style: string) {
  return composeSource(JSON.parse(shotSource(shot, assets, style)));
}
// 用上次合成时记录的来源重算提示词，与现有提示词不同即说明用户手动改过；来源无法识别时按已改处理，保守询问。
export function promptEdited(shot: ScriptShot) {
  if (!shot.imagePrompt && !shot.videoPrompt) return false;
  let source: unknown;
  try { source = JSON.parse(shot.promptSource); } catch { return true; }
  if (!sourceSchema.safeParse(source).success && !legacySourceSchema.safeParse(source).success) return true;
  const composed = composeSource(source);
  return composed.imagePrompt !== shot.imagePrompt || composed.videoPrompt !== shot.videoPrompt;
}
export function formatScript(data: ScriptDocument) {
  if (!data.shots.length) return "";
  return ["# " + (data.title.trim() || "分镜脚本"), data.style.trim() && "视觉风格：" + data.style.trim(), ...data.shots.map((shot, index) => {
    const assets = data.assets.filter(asset => shot.assetIds.includes(asset.id)).map(asset => asset.name.trim()).filter(Boolean).join("、");
    // 没有内容的字段不输出空行，避免下游节点收到只有标题的提示。
    return [
      "## 镜头 " + (index + 1) + " · " + shot.duration + " 秒",
      shot.scene.trim() && "场景：" + shot.scene, shot.time.trim() && "时间：" + shot.time, "画面：" + shot.description, shot.shotSize.trim() && "景别：" + shot.shotSize, shot.lighting.trim() && "光影：" + shot.lighting,
      shot.dialogue.trim() && "对白／旁白：" + shot.dialogue, shot.sound.trim() && "音效：" + shot.sound, shot.movement.trim() && "运镜：" + shot.movement,
      assets && "资产：" + assets,
      shot.imagePrompt && "### 图片提示词\n" + shot.imagePrompt,
      shot.videoPrompt && "### 视频提示词\n" + shot.videoPrompt,
    ].filter(Boolean).join("\n\n");
  })].filter(Boolean).join("\n\n");
}
