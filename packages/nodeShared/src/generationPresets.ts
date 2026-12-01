import { IconFocus2, IconSun } from "@tabler/icons-vue";

export const commonGenerationPresetGroup = "画面调整";

export function defineGenerationPresets<T extends { id: string }>(presets: readonly T[]) {
  return presets.map(preset => ({ ...preset, value: `{{preset ${preset.id}}}` }));
}

export function resolveGenerationPresets(text: string, read: (id: string) => string | undefined) {
  return text.trim().replace(/\{\{preset ([a-zA-Z0-9]+)\}\}/g, (token, id: string) => read(id) || token);
}

export function readGenerationPresetInstruction(stores: unknown, preset: { id: string; prompt: string }) {
  if (stores === undefined) return preset.prompt;
  if (!stores || typeof stores !== "object" || Array.isArray(stores)) throw new Error("内置提示词设置格式错误");
  const instructions = (stores as Record<string, unknown>).nodeInstructions;
  if (instructions === undefined) return preset.prompt;
  if (!instructions || typeof instructions !== "object" || Array.isArray(instructions)) throw new Error("内置提示词设置格式错误");
  const value = (instructions as Record<string, unknown>)[preset.id];
  if (value === undefined) return preset.prompt;
  if (typeof value !== "string" || !value.trim() || value.length > 16000) throw new Error("内置提示词必须是 1–16000 字符的非空文本");
  return value;
}

export const commonGenerationPresets = defineGenerationPresets([
  {
    id: "subjectFocus",
    group: commonGenerationPresetGroup,
    label: "突出主体",
    description: "保留主体细节，减弱背景干扰",
    icon: IconFocus2,
    prompt: "让主体轮廓清晰可辨，保留主体的颜色和材质细节。背景保持简洁，以较低对比度衬托主体。",
  },
  {
    id: "softLighting",
    group: commonGenerationPresetGroup,
    label: "柔和自然光",
    description: "保留高光和阴影中的细节",
    icon: IconSun,
    prompt: "使用柔和的自然光，明暗交界平缓，高光和阴影中都保留可见的材质细节。",
  },
]);
