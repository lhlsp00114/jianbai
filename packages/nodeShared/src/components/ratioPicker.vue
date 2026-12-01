<template>
  <div class="ratioOptions" role="group">
    <el-button v-for="item in ratios" :key="item" class="ratioButton" :disabled="disabled"
      :aria-label="`比例 ${ratioLabel(item)}`" :aria-pressed="ratio === item" @click="ratio = item">
      <span class="ratioContent">
        <span class="ratioShape" :style="ratioStyle(item)" aria-hidden="true" />
        <span>{{ ratioLabel(item) }}</span>
      </span>
    </el-button>
  </div>
</template>

<script lang="ts">
export function ratioLabel(value: string) {
  return value === "auto" || value === "adaptive" ? "自适应" : value;
}

export function ratioStyle(value: string) {
  const [width, height] = value.split(":").map(Number);
  if (!(width && width > 0 && height && height > 0)) return { width: "16px", height: "16px", borderStyle: "dashed" };
  return { width: `${16 * Math.min(width / height, 1)}px`, height: `${16 * Math.min(height / width, 1)}px` };
}
</script>

<script setup lang="ts">
import { ElButton } from "element-plus";

defineProps<{ ratios: string[]; disabled?: boolean }>();
const ratio = defineModel<string>({ required: true });
</script>

<style scoped lang="scss">
.ratioOptions {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;

  .ratioButton {
    height: 54px;
    margin: 0;
    padding: 8px 4px;
    color: var(--el-text-color-secondary);
    border: 0;
    border-radius: 8px;
    --el-button-bg-color: transparent;
    --el-button-hover-bg-color: transparent;
    --el-button-hover-text-color: var(--el-text-color-primary);
    --el-button-hover-border-color: transparent;

    &[aria-pressed="true"] {
      color: var(--el-text-color-primary);
      background: var(--el-fill-color);
    }

    .ratioContent {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      font-size: 12px;
    }
  }
}
.ratioShape {
  display: inline-block;
  flex-shrink: 0;
  border: 1px solid currentColor;
  border-radius: 2px;
  box-sizing: border-box;
}
@media (max-width: 380px) {
  .ratioOptions { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
</style>
