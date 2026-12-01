<template>
  <form class="superResolutionBar nodrag nopan nowheel" aria-label="阿里云超清" @submit.prevent="generate"
    @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop @keydown.stop @keydown.esc.prevent="emit('close')">
    <component :is="superResolutionTool.icon" :size="16" aria-hidden="true" />
    <span>阿里云超清</span>
    <select v-model="values.upscaleFactor" aria-label="放大倍数" title="放大倍数">
      <option v-for="factor in 4" :key="factor" :value="factor">{{ factor }}×</option>
    </select>
    <el-popover trigger="click" placement="bottom" :teleported="false" :showArrow="false" :width="210">
      <template #reference>
        <el-button text size="small" :icon="IconAdjustmentsHorizontal" aria-label="超清设置" title="超清设置" />
      </template>
      <div class="settings">
        <label v-for="field in choices" :key="field.key">{{ field.label }}
          <select v-model="values[field.key]">
            <option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </label>
        <label v-if="values.outputFormat === 'jpg'">JPG 输出质量
          <input v-model.number="values.outputQuality" type="number" min="30" max="100" required />
        </label>
      </div>
    </el-popover>
    <el-button text size="small" :icon="IconX" aria-label="退出超清" title="退出超清" @click="emit('close')" />
    <el-button type="primary" nativeType="submit" size="small" :disabled="disabled || invalidQuality">生成</el-button>
  </form>
</template>

<script setup lang="ts">
import { computed, reactive } from "vue";
import { ElButton, ElPopover } from "element-plus";
import { IconAdjustmentsHorizontal, IconX } from "@tabler/icons-vue";
import type { MediaToolSelection } from "@toonflow/node-shared/mediaTools";
import { superResolutionTool } from "../imageTools";

const props = defineProps<{ disabled?: boolean }>();
const emit = defineEmits<{ close: []; generate: [choice: MediaToolSelection] }>();
const fields = superResolutionTool.fields ?? [];
const choices = fields.filter(field => field.type === "select");
const values = reactive<Record<string, string | number>>(Object.fromEntries(fields.map(field => [field.key, field.value])));
const invalidQuality = computed(() => values.outputFormat === "jpg" && (!Number.isInteger(values.outputQuality)
  || Number(values.outputQuality) < 30 || Number(values.outputQuality) > 100));

function generate(event: SubmitEvent) {
  if (props.disabled || invalidQuality.value || !(event.currentTarget instanceof HTMLElement)) return;
  const initialValues = { ...values };
  if (values.outputFormat !== "jpg") delete initialValues.outputQuality;
  emit("generate", { tool: superResolutionTool, anchor: event.currentTarget, initialValues });
}
</script>

<style scoped lang="scss">
.superResolutionBar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 6px 5px 12px;
  color: var(--el-text-color-primary);
  background: var(--el-bg-color-overlay);
  border: 1px solid var(--el-border-color-light);
  border-radius: 10px;
  box-shadow: var(--el-box-shadow-light);
  font-size: 13px;
  white-space: nowrap;
  .el-button { margin: 0; }
  select, input {
    font: inherit;
    color: var(--el-text-color-primary);
    background: var(--el-bg-color-overlay);
    border: 1px solid var(--el-border-color);
    border-radius: 5px;
    padding: 3px 4px;
  }
  .settings {
    display: grid;
    gap: 8px;
    label { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    input { width: 60px; }
  }
}
</style>
