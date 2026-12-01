<template>
  <div v-if="formState.rules.length" class="modelForm">
    <form-create :key="formState.key" v-model="other" :rule="formState.rules" :option="formOptions">
      <template v-for="(_, name) in $slots" #[name]="scope"><slot :name="name" v-bind="scope" /></template>
    </form-create>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import formCreate, { type Options } from "@form-create/element-ui";
import {
  ElForm, ElFormItem, ElRow, ElCol, ElInput, ElInputNumber, ElSwitch,
  ElSelect, ElOption, ElCheckbox, ElCheckboxGroup, ElRadio, ElRadioGroup, ElRadioButton, ElSegmented,
} from "element-plus";
import type { NodeMediaModel } from "@toonflow/nodes-scaffold/runtime";

const props = defineProps<{ rules?: NodeMediaModel["rules"]; disabled?: boolean }>();
const other = defineModel<Record<string, unknown>>({ required: true });
const formState = computed(() => ({ rules: formCreate.copyRules(props.rules ?? []), key: Symbol() }));
const formOptions = computed<Options>(() => ({
  form: { labelPosition: "top", size: "small", disabled: props.disabled },
  appendValue: false,
  submitBtn: false,
  resetBtn: false,
}));

for (const [name, component] of Object.entries({
  "el-form": ElForm, "el-form-item": ElFormItem, "el-row": ElRow, "el-col": ElCol,
  "el-input": ElInput, "el-input-number": ElInputNumber, "el-switch": ElSwitch,
  "el-select": ElSelect, "el-option": ElOption, "el-checkbox": ElCheckbox,
  "el-checkbox-group": ElCheckboxGroup, "el-radio": ElRadio, "el-radio-group": ElRadioGroup,
  "el-radio-button": ElRadioButton, "el-segmented": ElSegmented,
})) formCreate.component(name, component);
</script>

<style scoped lang="scss">
.modelForm {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--el-border-color-lighter);

  :deep(.el-form-item) {
    margin-bottom: 14px;

    .el-form-item__label {
      margin-bottom: 8px;
      padding: 0;
      color: var(--el-text-color-secondary);
      font-size: 12px;
      font-weight: 500;
    }

    .el-select, .el-input-number { width: 100%; }

    .qualityChoices {
      display: flex;
      width: 100%;
      gap: 8px;

      .el-radio-button {
        flex: 1;
        min-width: 0;
        --el-radio-button-checked-bg-color: var(--el-color-primary-light-9);
        --el-radio-button-checked-text-color: var(--el-color-primary);
        --el-radio-button-checked-border-color: var(--el-color-primary);

        .el-radio-button__inner {
          width: 100%;
          padding: 8px 12px;
          font-size: 14px;
          border: 1px solid var(--el-border-color);
          border-radius: var(--el-border-radius-base);
          box-shadow: none;

          &:hover { color: var(--el-text-color-primary); }
        }

        &.is-active .el-radio-button__inner { border-color: var(--el-color-primary); }
      }
    }
  }

  :deep(.el-row > .el-col:last-child .el-form-item) { margin-bottom: 0; }
}
</style>
