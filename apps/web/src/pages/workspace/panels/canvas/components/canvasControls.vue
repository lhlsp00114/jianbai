<template>
  <mini-map
    v-if="showMap"
    class="canvasMiniMap"
    position="bottom-left"
    :pannable="true"
    :zoomable="true"
    nodeColor="var(--el-fill-color-dark)"
    maskColor="var(--el-mask-color-extra-light)"
    @click="({ position }) => setCenter(position.x, position.y, { zoom: viewport.zoom, duration: 250 })" />
  <panel class="canvasControlsPanel" position="bottom-left">
    <el-card class="canvasControlsCard" shadow="never" :bodyStyle="{ padding: '2px 4px' }">
      <div class="canvasControls">
        <el-tooltip :showArrow="false" :content="selectedTool === 'move' ? '移动工具，点击切换为抓手' : '抓手工具，点击切换为移动'" placement="top" :hideAfter="0" :enterable="false" :triggerKeys="[]">
          <el-button class="toolButton" :class="{ active: selectedTool === 'hand' }" text :aria-pressed="selectedTool === 'hand'" aria-label="切换移动和抓手工具" @click="selectedTool = selectedTool === 'move' ? 'hand' : 'move'">
            <component :is="selectedTool === 'move' ? IconPointer : IconHandStop" :size="18" aria-hidden="true" />
          </el-button>
        </el-tooltip>
        <span class="toolbarDivider" role="separator" />
        <el-tooltip :showArrow="false" :content="['撤销', workspaceActions?.shortcutLabel('undo')].filter(Boolean).join(' · ')" placement="top" :hideAfter="0" :enterable="false" :triggerKeys="[]">
          <el-button class="toolButton" text data-canvas-history :disabled="workspaceActions?.undoDisabled() ?? true" aria-label="撤销" @mousedown.prevent @click="workspaceActions?.undo()">
            <icon-arrow-back-up :size="18" aria-hidden="true" />
          </el-button>
        </el-tooltip>
        <el-tooltip :showArrow="false" :content="['重做', workspaceActions?.shortcutLabel('redo')].filter(Boolean).join(' · ')" placement="top" :hideAfter="0" :enterable="false" :triggerKeys="[]">
          <el-button class="toolButton" text data-canvas-history :disabled="workspaceActions?.redoDisabled() ?? true" aria-label="重做" @mousedown.prevent @click="workspaceActions?.redo()">
            <icon-arrow-forward-up :size="18" aria-hidden="true" />
          </el-button>
        </el-tooltip>
        <!-- trigger 用 contextmenu 是为了让整理按钮只由 arrangeNodes 控制显隐，同时仍保留点击外部自动关闭 -->
        <el-tooltip :showArrow="false" content="整理画布" placement="top" :hideAfter="0" :enterable="false" :triggerKeys="[]" :disabled="undoPopoverVisible">
          <span class="toolTrigger">
            <el-popover trigger="contextmenu" placement="top-start" :width="180" v-model:visible="undoPopoverVisible">
              <template #reference>
                <el-button class="toolButton" text :disabled="!canArrange" aria-label="整理画布" @click="arrangeNodes">
                  <icon-sitemap :size="18" />
                </el-button>
              </template>
              <div class="zoomMenu">
                <el-button class="zoomAction" style="width: 100%" text @click="undoArrange">撤销整理</el-button>
              </div>
            </el-popover>
          </span>
        </el-tooltip>
        <el-tooltip :showArrow="false" :content="showEdges ? '隐藏连线' : '显示连线'" placement="top" :hideAfter="0" :enterable="false" :triggerKeys="[]">
          <el-button
            class="toolButton"
            text
            :type="showEdges ? 'primary' : 'default'"
            :aria-pressed="showEdges"
            aria-label="显示或隐藏连线"
            @click="showEdges = !showEdges">
            <icon-arrow-guide :size="18" />
          </el-button>
        </el-tooltip>
        <span class="toolbarDivider" role="separator" />
        <el-tooltip :showArrow="false"
          content="缩放菜单（滚轮调整缩放）"
          placement="top"
          :hideAfter="0"
          :enterable="false"
          :triggerKeys="[]"
          :disabled="zoomMenuVisible">
          <span class="toolTrigger">
            <el-popover v-model:visible="zoomMenuVisible" trigger="click" placement="top-start" :width="216">
              <template #reference>
                <el-button
                  class="toolButton zoomButton"
                  text
                  aria-label="缩放菜单"
                  @wheel.stop.prevent="$event.deltaY && applyZoom(Math.min(800, Math.max(20, zoomPercent - Math.sign($event.deltaY))))">
                  {{ zoomPercent }}%
                </el-button>
              </template>
              <div class="zoomMenu">
                <el-input-number
                  class="zoomInput"
                  :model-value="zoomPercent"
                  :min="20"
                  :max="800"
                  :controls="false"
                  aria-label="缩放百分比"
                  @change="applyZoom">
                  <template #suffix>%</template>
                </el-input-number>
                <el-button class="zoomAction" text @click="zoomIn()">放大</el-button>
                <el-button class="zoomAction" text @click="zoomOut()">缩小</el-button>
                <el-button class="zoomAction" text @click="fitView({ duration: 250 })">适应视图</el-button>
                <div class="zoomDivider" role="separator" />
                <el-button class="zoomAction toggleAction" text :aria-pressed="showMap" @click="showMap = !showMap"><span>显示小地图</span><icon-check v-if="showMap" class="toggleCheck" :size="15" aria-hidden="true" /></el-button>
                <el-button class="zoomAction toggleAction" text :aria-pressed="snapEnabled" @click="snapEnabled = !snapEnabled"><span>网格吸附</span><icon-check v-if="snapEnabled" class="toggleCheck" :size="15" aria-hidden="true" /></el-button>
              </div>
            </el-popover>
          </span>
        </el-tooltip>
        <span class="toolbarDivider" role="separator" />
        <el-tooltip :showArrow="false" content="帮助" placement="top" :hideAfter="0" :enterable="false" :triggerKeys="[]" :disabled="workspaceActions?.helpVisible.value ?? false">
          <span class="toolTrigger">
            <el-popover v-model:visible="helpVisible" trigger="click" placement="top-start" :width="196">
              <template #reference>
                <el-button class="toolButton" text aria-label="帮助"><icon-help :size="18" /></el-button>
              </template>
              <div class="helpMenu">
                <el-button class="helpAction" text :icon="IconKeyboard" @click="workspaceActions?.showShortcuts">快捷键</el-button>
                <el-button class="helpAction" text :icon="IconBook" disabled>使用教程</el-button>
                <el-button class="helpAction" text :icon="IconBug" disabled>汇报 BUG</el-button>
                <el-button class="helpAction" text :icon="IconBrandWechat" disabled>加入交流群</el-button>
                <el-button class="helpAction" text :icon="IconBriefcase" disabled>商务合作</el-button>
              </div>
            </el-popover>
          </span>
        </el-tooltip>
      </div>
    </el-card>
  </panel>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, watch, type Ref } from "vue";
import { Panel, useVueFlow, type XYPosition } from "@vue-flow/core";
import { MiniMap } from "@vue-flow/minimap";
import { IconArrowBackUp, IconArrowForwardUp, IconBook, IconBug, IconBrandWechat, IconBriefcase, IconHandStop, IconHelp, IconKeyboard, IconPointer } from "@tabler/icons-vue";
import { ElMessage } from "element-plus";
import { arrangeCanvas } from "../arrangeCanvas";

const props = defineProps<{
  active: boolean;
  ready: boolean;
  canvasId: string;
  directory: string | undefined;
  batchHistory: (action: () => Promise<void>) => Promise<void>;
}>();
const emit = defineEmits<{ search: [] }>();
const snapEnabled = defineModel<boolean>("snapEnabled", { required: true });
const showEdges = defineModel<boolean>("showEdges", { required: true });
const selectedTool = defineModel<"move" | "hand" | "select">("selectedTool", { required: true });
const workspaceActions = inject<{
  undoDisabled: () => boolean;
  redoDisabled: () => boolean;
  undo: () => void;
  redo: () => void;
  helpVisible: Ref<boolean>;
  showShortcuts: () => void;
  shortcutLabel: (id: "undo" | "redo") => string;
}>("workspaceBottomActions");
const helpVisible = workspaceActions?.helpVisible ?? ref(false);
const showMap = ref(false);
const zoomMenuVisible = ref(false);
const flow = useVueFlow();
const { viewport, zoomTo, zoomIn, zoomOut, fitView, setCenter, getNodes, updateNode } = flow;
const zoomPercent = computed(() => Math.round(viewport.value.zoom * 100));
const layoutSnapshot = ref<{ id: string; position: XYPosition }[]>();
const undoPopoverVisible = ref(false);
const arranging = ref(false);
let arrangeController: AbortController | undefined;
const canArrange = computed(() => {
  const nodes = getNodes.value.filter((node) => !node.parentNode);
  return (
    !!props.canvasId &&
    !!props.directory &&
    !arranging.value &&
    nodes.length > 0 &&
    nodes.every((node) => node.dimensions.width > 0 && node.dimensions.height > 0)
  );
});
defineExpose({ arrangeNodes });

watch(
  () => [props.canvasId, props.directory],
  () => {
    arrangeController?.abort();
    layoutSnapshot.value = undefined;
    undoPopoverVisible.value = false;
  },
  { flush: "sync" }
);
onBeforeUnmount(() => arrangeController?.abort());

function applyZoom(value: number | undefined) {
  if (value !== undefined && Number.isFinite(value)) void zoomTo(value / 100);
}

async function arrangeNodes() {
  if (!canArrange.value) return;
  const controller = new AbortController();
  arrangeController = controller;
  arranging.value = true;
  try {
    await props.batchHistory(async () => {
      const { snapshot, arrangedNodeIds } = await arrangeCanvas(flow, controller.signal);
      controller.signal.throwIfAborted();
      if (!arrangedNodeIds.length) return;
      layoutSnapshot.value = snapshot;
      undoPopoverVisible.value = true;
    });
  } catch (error) {
    if (!controller.signal.aborted) ElMessage.error(error instanceof Error ? error.message : "整理画布失败");
  } finally {
    arrangeController = undefined;
    arranging.value = false;
  }
}

async function undoArrange() {
  const snapshot = layoutSnapshot.value;
  if (!snapshot) return;
  try {
    await props.batchHistory(async () => {
      const nodeIds = new Set(getNodes.value.map((node) => node.id));
      snapshot.forEach(({ id, position }) => {
        if (nodeIds.has(id)) updateNode(id, { position });
      });
      layoutSnapshot.value = undefined;
      undoPopoverVisible.value = false;
    });
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "撤销整理失败");
  }
}
</script>

<style lang="scss" scoped>
.canvasMiniMap.vue-flow__minimap { bottom: 46px; }

// 触屏放大控制按钮，地图与窄屏避让距离按 42px 的卡片高度同步；须写在窄屏规则之前，避免覆盖窄屏位置。
@media (any-pointer: coarse) {
  .canvasMiniMap.vue-flow__minimap { bottom: 54px; }
}

[data-canvas-layout="default"] {
  @container canvasWorkspace (max-width: 1040px) {
    .canvasControlsPanel.vue-flow__panel { bottom: 46px; }
    .canvasMiniMap.vue-flow__minimap { bottom: 92px; }

    @media (any-pointer: coarse) {
      .canvasControlsPanel.vue-flow__panel { bottom: 54px; }
      .canvasMiniMap.vue-flow__minimap { bottom: 108px; }
    }
  }
}

.canvasControlsPanel.vue-flow__panel.center { margin-inline: 0; }

.sideToolbar {
  .canvasControlsPanel {
    max-width: calc(100% - 30px);
    .canvasControlsCard { overflow-x: auto; scrollbar-width: none; }
  }

  // 矮屏的小地图与左侧工具栏处于同一高度，向内错开一个按钮的宽度。
  @media (max-height: 640px) {
    .canvasMiniMap.vue-flow__minimap { left: 54px; }
  }
}

@container canvasWorkspace (min-width: 769px) {
  .canvasMiniMap.vue-flow__minimap.besideControls { bottom: 0; }
}

.canvasControlsCard {
  border: 0;
  border-radius: 9px;
  background: var(--workspaceChromeSurface);
}

@media (any-pointer: coarse) {
  .canvasControlsCard { height: 42px; }
}

.canvasControls {
  display: flex;
  align-items: center;
  gap: 2px;

  .toolTrigger {
    display: inline-flex;
  }

  .toolButton {
    width: 27px;
    height: 30px;
    flex-shrink: 0;
    margin-left: 0;
    padding: 0;
    border-radius: 6px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    font-variant-numeric: tabular-nums;

    &:not(.is-disabled):hover, &:focus-visible { color: var(--el-text-color-primary); }
    &.active, &.is-text[aria-pressed="true"] { background: var(--el-fill-color-light); color: var(--el-text-color-primary); }
    &.is-disabled { color: var(--el-text-color-disabled); }
  }

  .zoomButton { width: auto; min-width: 42px; padding-inline: 4px; color: var(--el-text-color-primary); font-weight: 600; }

  .toolbarDivider {
    width: 1px;
    height: 12px;
    margin: 0 1px;
    background: var(--workspaceChromeDivider);
  }
}

.zoomMenu {
  display: flex;
  flex-direction: column;

  .zoomInput {
    width: 100%;
  }

  .zoomAction {
    justify-content: flex-start;
    margin-left: 0;

    &.toggleAction { justify-content: space-between; gap: 12px; }
  }

  .zoomDivider { height: 1px; margin: 6px 0; background: var(--el-border-color-lighter); }
}

.helpMenu {
  display: flex;
  flex-direction: column;
  gap: 4px;

  .helpAction {
    justify-content: flex-start;
    margin-left: 0;
  }
}
</style>
