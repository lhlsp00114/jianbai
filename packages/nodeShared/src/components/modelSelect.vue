<template>
  <el-select
    ref="selectRef"
    v-bind="$attrs"
    class="nodeModelTrigger"
    :popperClass="sizeDropdown ? 'nodeModelDropdown' : undefined"
    @click.capture="closeOnTriggerClick"
    @visibleChange="onVisibleChange">
    <template v-for="(_, slotName) in $slots" #[slotName]="slotProps">
      <slot :name="slotName" v-bind="slotProps ?? {}" />
    </template>
    <template v-if="empty && !$attrs.loading && modelLoginGuide && !$slots.empty" #empty>
      <component :is="modelLoginGuide" @login="selectRef?.blur()" />
    </template>
  </el-select>
</template>

<script setup lang="ts">
import { inject, ref, type Component, type ComputedRef } from "vue";
import { ElSelect } from "element-plus";

defineOptions({ inheritAttrs: false });
withDefaults(defineProps<{ empty?: boolean; sizeDropdown?: boolean }>(), { sizeDropdown: true });
const emit = defineEmits<{ visibleChange: [visible: boolean] }>();
defineSlots<InstanceType<typeof ElSelect>["$slots"]>();
const selectRef = ref<InstanceType<typeof ElSelect>>();
const modelLoginGuide = inject<ComputedRef<Component | undefined> | undefined>("modelLoginGuide", undefined);
let menuVisible = false;

function onVisibleChange(visible: boolean) {
  menuVisible = visible;
  emit("visibleChange", visible);
}

function closeOnTriggerClick(event: MouseEvent) {
  if (!menuVisible || !(event.target instanceof Element)) return;
  const trigger = event.target.closest(".el-select__wrapper");
  if (trigger?.closest(".nodeModelTrigger") !== event.currentTarget || event.target.closest(".el-select__clear")) return;
  event.stopPropagation();
  selectRef.value?.blur();
}
</script>

<style lang="scss">
.nodeModelTrigger {
  .el-select__wrapper, .el-input__wrapper { min-height: 30px; }
}

.nodeModelDropdown {
  --nodeModelMenuWidth: 260px;
  --nodeModelMenuMaxWidth: calc(100vw - 24px);
  --nodeModelMenuMaxHeight: min(280px, 60vh);

  &.el-select__popper {
    width: min(var(--nodeModelMenuWidth), var(--nodeModelMenuMaxWidth));

    .el-select-dropdown { min-width: 0 !important; }
    .el-select-dropdown__wrap { max-height: var(--nodeModelMenuMaxHeight); }
  }

  .el-cascader-panel {
    max-width: var(--nodeModelMenuMaxWidth);

    .el-cascader-menu {
      width: var(--nodeModelMenuWidth);
      min-width: 0;

      .el-cascader-node { padding-left: 12px; }
      .el-cascader-node__label { padding: 0; }

      .el-cascader-menu__wrap.el-scrollbar__wrap {
        height: auto;
        min-height: 34px;
        max-height: var(--nodeModelMenuMaxHeight);
      }
    }
  }
}
</style>
