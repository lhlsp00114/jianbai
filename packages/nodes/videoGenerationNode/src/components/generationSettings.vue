<template>
  <el-select
    v-if="modes.length"
    v-model="mode"
    class="modeSelect nodrag nopan nowheel"
    size="small"
    :disabled="disabled"
    placement="top-start"
    :fallbackPlacements="['bottom-start']"
    aria-label="视频生成模式"
    @pointerdown.stop
    @mousedown.stop
    @keydown.stop>
    <el-option v-for="item in modes" :key="item.value" :value="item.value" :label="item.label" />
  </el-select>
  <el-popover ref="settingsPopover" v-model:visible="settingsVisible" trigger="click" placement="top-start" :appendTo="settingsTarget" width="min(420px, calc(100vw - 24px))" :disabled="disabled" :showArrow="false" :popperStyle="{ padding: '20px', borderRadius: '14px' }">
    <template #reference>
      <el-button ref="settingsTrigger" class="settingsButton" text size="small" :disabled="disabled" :aria-expanded="settingsVisible" aria-label="视频生成设置">
        <span v-if="ratios.length" class="ratioShape" :style="ratioStyle(ratio)" aria-hidden="true" />
        <span>{{ [ratios.length ? ratioLabel(ratio) : '', resolutions.length ? resolution : '', duration ? `${duration}秒` : ''].filter(Boolean).join(' · ') || '视频设置' }}</span>
        <component :is="settingsVisible ? IconChevronDown : IconChevronUp" :size="14" aria-hidden="true" />
      </el-button>
    </template>
    <div ref="settingsSurface" :id="settingsSurfaceId" class="settingsSurface nodrag nopan nowheel" @pointerdown.stop @mousedown.stop @dblclick.stop @keydown.stop @wheel.stop>
    <div v-if="settingsSurface" class="generationSettings">
      <div v-if="durations.length" class="outputField">
        <div class="sectionLabel durationLabel">
          <span>视频时长</span>
          <span v-if="useDurationSlider" class="durationValue">{{ displayedDuration }}s</span>
        </div>
        <template v-if="useDurationSlider">
          <input
            class="durationSlider"
            type="range"
            :value="durationIndex"
            min="0"
            :max="durations.length - 1"
            step="1"
            :style="{ '--durationProgress': durationProgress }"
            :disabled="disabled"
            aria-label="视频时长"
            :aria-valuetext="`${displayedDuration}秒`"
            @input="durationDraftIndex = ($event.target as HTMLInputElement).valueAsNumber"
            @change="commitDuration" />
          <div class="durationBounds" aria-hidden="true">
            <span>{{ durations[0] }}s</span>
            <span>{{ durations.at(-1) }}s</span>
          </div>
        </template>
        <div v-else class="durationOptions" role="group" aria-label="视频时长">
          <button v-for="item in durations" :key="item" type="button" :disabled="disabled" :aria-label="`${item}秒`" :aria-pressed="duration === item" @click="duration = item">{{ item }}s</button>
        </div>
      </div>
      <div v-if="resolutions.length" class="outputField">
        <div class="sectionLabel">分辨率</div>
        <div class="resolutionOptions" role="group" aria-label="视频分辨率">
          <button v-for="item in resolutions" :key="item" type="button" :disabled="disabled" :aria-pressed="resolution === item" @click="resolution = item">{{ item }}</button>
        </div>
      </div>
      <div v-if="ratios.length" class="sectionLabel">比例</div>
      <ratioPicker v-if="ratios.length" v-model="ratio" :ratios="ratios" :disabled="disabled" aria-label="视频比例" />
      <div v-if="model?.audio === 'optional'" class="audioOption">
        <span class="sectionLabel">生成音频</span>
        <el-switch v-model="generateAudio" :disabled="disabled" aria-label="生成音频" />
      </div>
      <modelForm class="modelOptions" v-model="other" :rules="settingsRules" :disabled="disabled" />
    </div>
    </div>
  </el-popover>
</template>

<script setup lang="ts">
import { computed, inject, ref, useId, watch, type Ref } from "vue";
import { useNode, useVueFlow } from "@vue-flow/core";
import { ElButton, ElPopover, ElSelect, ElOption, ElSwitch } from "element-plus";
import { IconChevronDown, IconChevronUp } from "@tabler/icons-vue";
import type { NodeMediaModel } from "@toonflow/nodes-scaffold/runtime";
import ratioPicker, { ratioLabel, ratioStyle } from "@toonflow/node-shared/ratioPicker";
import modelForm from "@toonflow/node-shared/modelForm";
import { videoReferenceLimits, videoResolutions } from "@toonflow/node-shared/videoModelOptions";

const props = defineProps<{ model?: NodeMediaModel; disabled?: boolean; ratios: string[]; durations: number[] }>();
const settingsSurfaceId = `videoSettings${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
// 面板插入 DOM 后再创建控件，确保内嵌下拉菜单的 Teleport 目标已存在。
const settingsSurface = ref<HTMLElement>();
const modelRules = computed(() => props.model?.rules);
const settingsRules = computed(() => (modelRules.value ?? []).map(rule =>
  ["select", "el-select"].includes(String(rule.type))
    ? { ...rule, props: { ...rule.props, teleported: true, appendTo: `#${settingsSurfaceId}`, placement: "top-start", fallbackPlacements: ["top-start", "top-end"] } }
    : rule));
const settingsVisible = ref(false);
const expandedPrompt = inject<Ref<boolean> | undefined>("expandedGenerationPrompt", undefined);
watch([() => props.disabled, () => expandedPrompt?.value], () => {
  settingsVisible.value = false;
});
const settingsPopover = ref<InstanceType<typeof ElPopover>>();
const settingsTrigger = ref<InstanceType<typeof ElButton>>();
const { node } = useNode();
const { viewport } = useVueFlow();
const settingsTarget = computed(() => {
  if (expandedPrompt?.value) return undefined;
  const element = settingsTrigger.value?.$el as HTMLElement | undefined;
  return element?.closest<HTMLElement>(".vue-flow__node") ?? element?.closest<HTMLElement>(".nodeSkeleton") ?? undefined;
});
watch(() => settingsVisible.value ? [viewport.value.x, viewport.value.y, viewport.value.zoom,
  node.computedPosition.x, node.computedPosition.y, node.dimensions.width, node.dimensions.height] : [], () => {
  void settingsPopover.value?.popperRef?.popperInstanceRef?.update();
}, { flush: "post" });
const duration = defineModel<number | undefined>("duration", { required: true });
const resolution = defineModel<string>("resolution", { required: true });
const ratio = defineModel<string>("ratio", { required: true });
const mode = defineModel<string>("mode", { required: true });
const generateAudio = defineModel<boolean>("generateAudio", { required: true });
const other = defineModel<Record<string, unknown>>("other", { required: true });
const modeLabels: Record<string, string> = {
  text: "文生视频", singleImage: "单图参考", startEndRequired: "首尾帧", endFrameOptional: "尾帧可选", startFrameOptional: "首帧可选",
};
const modes = computed(() => (props.model?.mode ?? []).map(item => ({
  value: JSON.stringify(item),
  label: Array.isArray(item) ? arrayModeLabel(item) : modeLabels[item] ?? item,
})));
const durations = computed(() => props.durations);
const useDurationSlider = computed(() => durations.value.length > 3);
const durationDraftIndex = ref<number>();
// 滑块按档位移动，每一格对应模型支持的一个时长。
const durationIndex = computed(() => durationDraftIndex.value ?? Math.max(0, durations.value.findIndex(item => item === duration.value)));
const displayedDuration = computed(() => durations.value[durationIndex.value]);
const durationProgress = computed(() => durationIndex.value / Math.max(1, durations.value.length - 1));
const resolutions = computed(() => videoResolutions(props.model, duration.value, ratio.value));

watch([durations, duration, settingsVisible], () => { durationDraftIndex.value = undefined; });

function commitDuration(event: Event) {
  const index = (event.target as HTMLInputElement).valueAsNumber;
  const value = durations.value[index];
  durationDraftIndex.value = undefined;
  if (!props.disabled && value !== undefined) duration.value = value;
}

function arrayModeLabel(value: string[]) {
  const limits = videoReferenceLimits(value);
  if (props.model?.mode?.length && props.model.mode.filter(Array.isArray).length > 1) {
    if (limits.IMAGE && !limits.VIDEO && !limits.AUDIO) return "多图参考";
    if (limits.VIDEO && !limits.IMAGE && !limits.AUDIO) return "视频参考";
  }
  return "全能参考";
}

</script>

<style scoped lang="scss">
@use "@toonflow/node-shared/generationSettings.scss";

.modeSelect {
  width: 96px;
  flex: 0 0 96px;
}
.resolutionOptions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 108px), 1fr));
  gap: 4px;
  padding: 4px;
  border-radius: 8px;
  background: var(--el-fill-color-light);

  button {
    min-width: 0;
    min-height: 28px;
    padding: 4px 6px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--el-text-color-secondary);
    font: inherit;
    font-size: 12px;
    overflow-wrap: anywhere;
    cursor: pointer;

    &[aria-pressed="true"], &:hover:not(:disabled) {
      background: var(--el-fill-color);
      color: var(--el-text-color-primary);
    }
    &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: -2px; }
    &:disabled { opacity: 0.55; cursor: not-allowed; }
  }
}
.generationSettings {
  .outputField {
    margin-bottom: 18px;

    .durationLabel, .durationBounds {
      display: flex;
      justify-content: space-between;
      font-variant-numeric: tabular-nums;
    }

    .durationValue { color: var(--el-text-color-primary); font-weight: 600; }
    .durationBounds {
      margin-top: 5px;
      color: var(--el-text-color-secondary);
      font-size: 11px;
      line-height: 14px;
    }

    .durationSlider {
      --durationThumbWidth: 4px;
      --durationInset: 8px;
      --durationThumbCenter: calc(var(--durationInset) + var(--durationThumbWidth) / 2);
      --durationFill: calc(var(--durationThumbCenter) + var(--durationProgress) * (100% - 2 * var(--durationThumbCenter)));
      appearance: none;
      display: block;
      width: 100%;
      height: 32px;
      margin: 0;
      box-sizing: border-box;
      padding: 0;
      border: 0;
      border-radius: 8px;
      // 留出手柄行程的内边距，填充边缘与手柄中心对齐。
      padding-inline: var(--durationInset);
      background:
        linear-gradient(to right, var(--el-fill-color-darker) var(--durationFill), transparent var(--durationFill)),
        var(--el-fill-color-light);
      cursor: pointer;

      &::-moz-range-track { background: transparent; }
      &::-webkit-slider-thumb {
        appearance: none;
        width: var(--durationThumbWidth);
        height: 16px;
        border-radius: 2px;
        background: var(--el-text-color-primary);
      }
      &::-moz-range-thumb {
        width: var(--durationThumbWidth);
        height: 16px;
        border: 0;
        border-radius: 2px;
        background: var(--el-text-color-primary);
      }
    }

    .durationOptions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;

      button {
        flex: 1 0 56px;
        min-height: 34px;
        padding: 0 8px;
        border: 1px solid var(--el-border-color-lighter);
        border-radius: 8px;
        background: transparent;
        color: var(--el-text-color-secondary);
        font: inherit;
        font-variant-numeric: tabular-nums;
        cursor: pointer;

        &[aria-pressed="true"], &:hover:not(:disabled) {
          border-color: var(--el-text-color-secondary);
          background: var(--el-fill-color-light);
          color: var(--el-text-color-primary);
        }
      }
    }

    .durationSlider, .durationOptions button {
      &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: -2px; }
      &:disabled { opacity: 0.55; cursor: not-allowed; }
    }
  }
  .audioOption {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 18px;
    .sectionLabel { margin: 0; }
  }
  :deep(.el-select__wrapper) {
    min-height: 34px;
    border-radius: 8px;
    background: var(--el-fill-color-light);
    box-shadow: none;
    &.is-hovering, &.is-focused { box-shadow: 0 0 0 1px var(--el-border-color) inset; }
  }
}
</style>
