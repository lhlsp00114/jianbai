import { IconArrowsHorizontal, IconBox, IconCamera, IconFocus2, IconMovie } from "@tabler/icons-vue";
import { commonGenerationPresetGroup, commonGenerationPresets, defineGenerationPresets, readGenerationPresetInstruction } from "@toonflow/node-shared/generationPresets";

export const videoPromptPresetColumns = [["镜头运动"], ["动作与过渡", commonGenerationPresetGroup]] as const;
export const frameTransitionPresetId = "frameTransition";

export const videoPromptPresets = [
  ...commonGenerationPresets,
  ...defineGenerationPresets([
    {
      id: "fixedSubtleMotion",
      group: "动作与过渡",
      label: "固定机位微动",
      description: "保持构图，只表现细微动作",
      icon: IconCamera,
      prompt: "镜头固定，构图保持稳定。主体只做提示词中指定的细微动作，动作结束后自然停住。",
    },
    {
      id: "slowPushIn",
      group: "镜头运动",
      label: "缓慢推近",
      description: "镜头平稳靠近主体",
      icon: IconFocus2,
      prompt: "镜头沿视线缓慢推近主体，主体在画面中逐渐放大，结尾保持画面稳定。",
    },
    {
      id: "lateralTracking",
      group: "镜头运动",
      label: "横移跟拍",
      description: "跟随主体移动，保持景别稳定",
      icon: IconArrowsHorizontal,
      prompt: "镜头沿主体行进方向平稳横移，始终跟随主体，保持景别和主体在画面中的位置稳定。",
    },
    {
      id: "productDetailReveal",
      group: "镜头运动",
      label: "产品细节展示",
      description: "从产品整体过渡到细节近景",
      icon: IconBox,
      prompt: "从产品整体开始，镜头缓慢靠近提示词中指定的细节，最后在近景短暂停留。保持产品形状、材质和已有标识一致。",
    },
    {
      id: frameTransitionPresetId,
      group: "动作与过渡",
      label: "首尾帧过渡",
      description: "需要首尾帧模式和两张参考图",
      icon: IconMovie,
      prompt: "从首帧的姿态和构图开始，沿提示词描述的动作自然过渡，结尾对齐尾帧的姿态、位置和构图。保持主体外观一致。",
    },
  ]),
];

export function readVideoPresetPrompt(stores: unknown, id: string) {
  const preset = videoPromptPresets.find(item => item.id === id);
  if (!preset) throw new Error("未知的内置提示词");
  return readGenerationPresetInstruction(stores, preset);
}
