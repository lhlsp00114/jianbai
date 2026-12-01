<template>
  <main class="workspacePage" :inert="workspaceStore.projectLoadingVisible" :style="{ '--agentWidth': `${agentVisible ? agentWidth : 0}px` }">
    <canvasPanel
      :key="workspaceStore.project?.directory"
      v-model:selectedTool="selectedTool"
      v-model:agentVisible="agentVisible"
      ref="canvasPanelRef"
      class="canvasPanel"
      :class="{ backgroundPanel: activePanel !== 'canvas' }"
      :inert="activePanel !== 'canvas'"
      :aria-hidden="activePanel !== 'canvas'"
      :active="activePanel === 'canvas'"
      :createDefaultCanvas="createDefaultCanvas"
      :menuTarget="projectMenuTarget"
      :settingsVisible="workspaceDialogOpen" />
    <keep-alive :key="workspaceStore.project?.directory" :max="1">
      <documentPanel
        v-if="activePanel === 'document'"
        :key="workspaceStore.project?.directory"
        :ref="setDocumentPanel"
        :readNode="readDocumentNode"
        :readNodes="readDocumentNodes"
        :focusNode="focusDocumentNode"
        :mountNode="mountDocumentNode"
        :resolveNodeFile="resolveDocumentNodeFile"
        :observeNode="observeDocumentNode"
        :flushNodes="flushDocumentNodes"
        :fileAction="performFileAction"
        :saveNode="saveDocumentNode" />
    </keep-alive>
    <div class="workspaceHeader">
      <workspaceMenu minimal @openSettings="settingsVisible = true" />
      <div ref="projectMenuTarget" class="projectMenuTarget" />
    </div>
    <div class="workspaceTools">
      <workspacePanelSwitcher class="panelSwitcher" :activePanel="activePanel" :showComic="isComicProject" @change="switchPanel" />
      <el-tooltip v-if="!agentVisible" content="见白 Agent" placement="top" :showArrow="false" :hideAfter="0">
        <agentOrbButton class="agentButton" :aria-expanded="agentVisible" aria-controls="agentPanel" @click="agentVisible = true" />
      </el-tooltip>
    </div>
    <floatingAgent ref="floatingAgentRef" v-model="agentVisible" :inert="workspaceStore.projectLoadingVisible" @resize="agentWidth = $event" />
    <settings ref="settingsDialog" v-model="settingsVisible" />
    <el-dialog v-model="shortcutsVisible" title="快捷键" width="min(560px, calc(100vw - 32px))" alignCenter appendToBody>
      <div class="shortcutsMenu">
        <div v-for="field in canvasShortcutFields" :key="field.id" class="shortcutItem">
          <span class="shortcutLabel">{{ field.label }}</span>
          <span class="shortcutKeys">{{ shortcutLabel(generalSettings.canvasShortcuts[field.id]) || '未绑定' }}</span>
        </div>
      </div>
    </el-dialog>
    <modelInstallDialog ref="modelInstaller" />
  </main>
</template>

<script setup lang="ts">
import { translate } from "@toonflow/i18n/vue";
import { computed, defineAsyncComponent, nextTick, onMounted, onScopeDispose, provide, ref, shallowRef, watch, type ComponentPublicInstance } from "vue";
import { onBeforeRouteLeave, useRoute, useRouter } from "vue-router";
import axios from "axios";
import { ElMessage, ElMessageBox } from "element-plus";
import type { AgentMention } from "@toonflow/server/agent/types";
import settings from "@/components/settings/index.vue";
import modelInstallDialog from "@/components/settings/panels/pluginMarket/modelInstallDialog.vue";
import { generalSettings } from "@/stores/settings";
import { useWorkspaceStore } from "@/stores/workspace";
import { shortcutLabel, canvasShortcutFields } from "@/lib/canvasShortcuts";
import type { CanvasTextHistory } from "@toonflow/node-shared/canvasTextHistory";
import { registerWorkspaceControl, waitForControlValue } from "@/lib/mcpControl";
import { useProviderBalances } from "@/lib/providerBilling";
import canvasPanel from "./panels/canvas/canvasHost.vue";
import type { DocumentNodeOptions } from "./panels/canvas/canvasFiles";
import workspaceMenu from "./components/workspaceMenu.vue";
import workspacePanelSwitcher from "./components/workspacePanelSwitcher.vue";
import floatingAgent from "./components/floatingAgent.vue";
import agentOrbButton from "./components/agentOrbButton.vue";

const documentPanel = defineAsyncComponent(() => import("./panels/document/index.vue"));
const route = useRoute();
const router = useRouter();
const workspaceStore = useWorkspaceStore();
const isComicProject = computed(() => workspaceStore.project?.projectKind === "infiniteComic");
const activePanel = ref<"canvas" | "document">(isComicProject.value && route.query.panel === "document" ? "document" : "canvas");
const createDefaultCanvas = ref(activePanel.value === "canvas");
const selectedTool = ref<"move" | "hand">("move");
const textHistory = shallowRef<CanvasTextHistory>();
const historyBusy = ref(false);
provide("canvasTextHistory", textHistory);

function clearTextHistory(event: Event) {
  if (!(event.target instanceof Element) || event.target.closest("[data-canvas-history]")) return;
  if (!textHistory.value?.element.contains(event.target)) textHistory.value = undefined;
}

async function changeHistory(direction: "undo" | "redo") {
  if (historyBusy.value || settingsVisible.value || activePanel.value !== "canvas") return;
  const editing = textHistory.value;
  // 编辑器内部没有更多历史时也不回退到画布撤销，避免误移动或移除节点。
  if (editing && (!editing.element.isConnected || !editing.element.getClientRects().length)) {
    textHistory.value = undefined;
    return;
  }
  historyBusy.value = true;
  try {
    if (editing) await editing.change(direction);
    else await canvasPanelRef.value?.changeHistory(direction);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "恢复编辑内容失败");
  } finally { historyBusy.value = false; }
}
const sideButtonEvents = ["mousedown", "mouseup", "auxclick"] as const;
// 鼠标侧键会直接触发原生历史导航，需在 DOM 事件阶段拦截，避免生成中的工作区被误关闭。
function preventSideButtonNavigation(event: MouseEvent) {
  if (event.button === 3 || event.button === 4) event.preventDefault();
}
onMounted(() => {
  void openInitialWorkspaceTool();
  document.addEventListener("pointerdown", clearTextHistory, true);
  document.addEventListener("focusin", clearTextHistory, true);
  for (const eventName of sideButtonEvents) window.addEventListener(eventName, preventSideButtonNavigation, true);
});
onScopeDispose(() => {
  document.removeEventListener("pointerdown", clearTextHistory, true);
  document.removeEventListener("focusin", clearTextHistory, true);
  for (const eventName of sideButtonEvents) window.removeEventListener(eventName, preventSideButtonNavigation, true);
});
useProviderBalances();
const agentVisible = ref(false);
const agentWidth = ref(0);
const settingsVisible = ref(false);
const settingsDialog = ref<InstanceType<typeof settings>>();
const modelInstaller = ref<InstanceType<typeof modelInstallDialog>>();
const workspaceDialogOpen = computed(() => settingsVisible.value || !!modelInstaller.value?.visible);
provide("openSettingsPanel", (id: string) => settingsDialog.value?.openPanel(id));
provide("openModelInstaller", (id: string) => modelInstaller.value?.open(id));
const helpVisible = ref(false);
const shortcutsVisible = ref(false);

function showShortcuts() {
  helpVisible.value = false;
  shortcutsVisible.value = true;
}

const canvasPanelRef = ref<InstanceType<typeof canvasPanel>>();
provide("workspaceBottomActions", {
  undoDisabled: () => !canvasPanelRef.value?.canvasReady || (!textHistory.value && !canvasPanelRef.value?.canUndo) || historyBusy.value || settingsVisible.value,
  redoDisabled: () => !canvasPanelRef.value?.canvasReady || (!textHistory.value && !canvasPanelRef.value?.canRedo) || historyBusy.value || settingsVisible.value,
  undo: () => void changeHistory("undo"),
  redo: () => void changeHistory("redo"),
  helpVisible,
  showShortcuts,
  shortcutLabel: (id: "undo" | "redo") => shortcutLabel(generalSettings.value.canvasShortcuts[id]),
});
const projectMenuTarget = ref<HTMLElement>();
const floatingAgentRef = ref<InstanceType<typeof floatingAgent>>();
watch([activePanel, () => workspaceStore.project?.directory, () => canvasPanelRef.value?.canvasId], () => {
  textHistory.value = undefined;
}, { flush: "sync" });
watch(() => canvasPanelRef.value?.canvasListReady, ready => {
  workspaceStore.projectLoading = !ready;
}, { immediate: true });
onScopeDispose(() => { workspaceStore.projectLoading = false; });
const documentPanelCache = shallowRef<{ directory: string; instance: InstanceType<typeof documentPanel> }>();
const documentPanelRef = computed(() => documentPanelCache.value?.directory === workspaceStore.project?.directory ? documentPanelCache.value?.instance : undefined);
watch(() => workspaceStore.project?.directory, () => {
  documentPanelCache.value?.instance.cancelSave();
  documentPanelCache.value = undefined;
}, { flush: "sync" });
function setDocumentPanel(value: Element | ComponentPublicInstance | null) {
  const directory = workspaceStore.project?.directory;
  // KeepAlive 失活会清空模板 ref，保留同一工作区实例以协调后台文档保存和文件操作。
  if (value && directory) documentPanelCache.value = { directory, instance: value as InstanceType<typeof documentPanel> };
}
provide("canvas", () => canvasPanelRef.value?.getCanvasContext());
provide("mentionCanvas", () => canvasPanelRef.value?.mentionSource);
provide("sendNodeToAgent", async (nodeId: string, outputIds: string[], prompt?: string) => {
  const source = canvasPanelRef.value?.mentionSource;
  const canvasId = source?.currentCanvasId();
  if (!source || !canvasId) throw new Error("请先打开画布");
  const mentions = (await Promise.all(outputIds.map(outputId => source.selectCanvas(canvasId, nodeId, outputId))))
    .filter((mention): mention is AgentMention => !!mention);
  if (!mentions.length) throw new Error("此节点没有可发送的输出");
  agentVisible.value = true;
  if (!floatingAgentRef.value) throw new Error("Agent 面板尚未准备好，请重试");
  await floatingAgentRef.value.insertMentions(mentions, prompt);
});
provide("activateCanvasPanel", () => switchPanel("canvas"));
provide("performWorkspaceFileAction", (directory: string, action: "copy" | "rename" | "move" | "delete", path: string, target?: string, entryType: "canvas" | "directory" = "canvas") =>
  documentPanelRef.value ? documentPanelRef.value.performFileAction(directory, action, path, target, entryType) : performFileAction(directory, action, path, target));

const controlLifetime = new AbortController();
onScopeDispose(() => {
  controlLifetime.abort(new Error("工作区已关闭"));
  // 离开守卫已完成保存，先释放文档观察者，避免画布卸载被当成节点删除。
  documentPanelRef.value?.cancelSave();
});
registerWorkspaceControl({
  getState: () => ({
    directory: workspaceStore.project?.directory ?? null,
    canvasId: canvasPanelRef.value?.canvasId || null,
    canvasIds: canvasPanelRef.value?.canvasIds ?? [],
    panel: activePanel.value,
    tools: canvasPanelRef.value?.canvasReady ? canvasPanelRef.value.getCanvasContext()?.tools ?? [] : [],
    document: documentPanelRef.value?.getDocument(false),
  }),
  flushSave,
  async call(request, signal) {
    const directory = workspaceStore.project?.directory;
    if (!directory) throw new Error("请先打开工作区");
    const callSignal = AbortSignal.any([signal, controlLifetime.signal]);
    const checkDirectory = () => {
      callSignal.throwIfAborted();
      if (directory !== workspaceStore.project?.directory) throw new Error("工作区已切换，本次调用已停止");
    };
    checkDirectory();
    if (request.name === "switchPanel") {
      if (request.args.panel !== "canvas" && request.args.panel !== "document") throw new Error("未知面板");
      if (!(await switchPanel(request.args.panel))) throw new Error("面板切换失败，请检查文档是否保存成功");
      if (request.args.panel === "document") await waitForControlValue(() => documentPanelRef.value?.ready ? documentPanelRef.value : undefined, callSignal);
      checkDirectory();
      return { panel: activePanel.value };
    }
    if (["getDocument", "openDocument", "writeDocument"].includes(request.name)) {
      if (!(await switchPanel("document"))) throw new Error("文档面板无法打开");
      const panel = await waitForControlValue(() => documentPanelRef.value?.ready ? documentPanelRef.value : undefined, callSignal);
      checkDirectory();
      if (request.name === "openDocument") await panel.openDocument(request.args, callSignal);
      if (request.name === "writeDocument") await panel.writeDocument(request.args, callSignal);
      checkDirectory();
      return panel.getDocument();
    }
    const context = request.canvasId ? await canvasPanelRef.value?.resolveCanvasContext(request.canvasId, callSignal) : await waitForControlValue(
      () => (canvasPanelRef.value?.canvasReady || (!canvasPanelRef.value?.canvasId && canvasPanelRef.value?.canvasListReady) ? canvasPanelRef.value.getCanvasContext() : undefined),
      callSignal
    );
    checkDirectory();
    if (!context) throw new Error("目标画布不可用");
    return context.call({ name: request.name, args: request.args }, callSignal);
  },
});

async function flushSave() {
  await documentPanelRef.value?.flushSave();
  await canvasPanelRef.value?.flushSave();
}

onBeforeRouteLeave(async () => {
  if (canvasPanelRef.value?.saveBusy) {
    ElMessage.warning("画布操作尚未完成，请稍后退出");
    return false;
  }
  try {
    await flushSave();
    return true;
  } catch (error) {
    const message = axios.isAxiosError<{ message?: string }>(error)
      ? error.response?.data?.message || error.message
      : error instanceof Error
      ? error.message
      : translate("项目保存失败");
    const leave = await ElMessageBox.confirm(`无法保存项目：${message}。文件或目录可能已被移动或删除。仍然退出将丢弃尚未保存的修改。`, "项目未保存", {
      type: "warning",
      confirmButtonText: "仍然退出",
      cancelButtonText: "留在项目",
      closeOnClickModal: false,
    }).then(
      () => true,
      () => false
    );
    if (leave) {
      documentPanelRef.value?.cancelSave();
      canvasPanelRef.value?.cancelSave();
    }
    return leave;
  }
});

async function switchPanel(value: string | number | boolean) {
  if (value === "comic" && isComicProject.value) return !await router.push({ path: "/comic", query: { comicFile: route.query.comicFile } });
  if (value !== "canvas" && value !== "document") return false;
  try {
    if (activePanel.value === "document") await documentPanelRef.value?.flushSave();
    if (value === "canvas" && !canvasPanelRef.value?.canvasId) createDefaultCanvas.value = true;
    activePanel.value = value;
    await nextTick();
    return true;
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "文本保存失败");
    return false;
  }
}

async function openInitialWorkspaceTool() {
  const tool = route.query.tool;
  if (!isComicProject.value || activePanel.value !== "canvas" || (tool !== "nodes" && tool !== "history" && tool !== "upload" && tool !== "search")) return;
  const upload = workspaceStore.pendingCanvasUpload;
  workspaceStore.pendingCanvasUpload = null;
  if (tool === "upload" && (!upload || upload.directory !== workspaceStore.project?.directory)) return;
  try {
    const signal = AbortSignal.any([controlLifetime.signal, AbortSignal.timeout(30000)]);
    const panel = await waitForControlValue(() => canvasPanelRef.value?.canvasReady ? canvasPanelRef.value : undefined, signal);
    if (activePanel.value !== "canvas") return;
    if (tool === "upload" && upload) await panel.uploadFiles(upload.files);
    else if (tool === "search") panel.openNodeSearch();
    else if (tool === "nodes" || tool === "history") panel.toggleWorkspaceTool(tool);
  } catch (error) {
    if (!controlLifetime.signal.aborted) ElMessage.error(error instanceof Error ? error.message : "画布工具尚未就绪");
  }
}

function readDocumentNode(directory: string, canvasPath: string, nodeId: string) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.readDocumentNode(directory, canvasPath, nodeId);
}

function readDocumentNodes(directory: string, options?: DocumentNodeOptions) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.readDocumentNodes(directory, options);
}

async function focusDocumentNode(directory: string, canvasPath: string, nodeId: string) {
  if (!directory || workspaceStore.project?.directory !== directory) throw new Error("工作目录已切换，请重新选择节点");
  if (!await switchPanel("canvas")) throw new Error("画布面板无法打开");
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  await canvasPanelRef.value.focusDocumentNode(directory, canvasPath, nodeId);
}

function mountDocumentNode(directory: string, canvasPath: string, nodeId: string, target: HTMLElement) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.mountDocumentNode(directory, canvasPath, nodeId, target);
}

function resolveDocumentNodeFile(directory: string, path: string) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.resolveDocumentNodeFile(directory, path);
}

function observeDocumentNode(directory: string, canvasPath: string, nodeId: string, onState: (state: { dirty: boolean; error: string; deleted: boolean }) => void) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.observeDocumentNode(directory, canvasPath, nodeId, onState);
}

async function flushDocumentNodes() {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  await canvasPanelRef.value.flushSave();
}

function performFileAction(directory: string, action: "copy" | "rename" | "move" | "delete", path: string, target?: string, nodeId?: string) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.performFileAction(directory, action, path, target, nodeId);
}

function saveDocumentNode(directory: string, canvasPath: string, nodeId: string, handleId: string, text: string, expectedText?: string) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.saveDocumentNode(directory, canvasPath, nodeId, handleId, text, expectedText);
}
</script>

<style scoped lang="scss">
.workspacePage {
  position: relative;
  width: 100%;
  height: 100dvh;
  // 画布的选区端口和工具条可以移出视口，不能把工作区变成浏览器滚动区域。
  overflow: clip;
  background-color: var(--el-bg-color);

  :deep(.workspaceMenu > .el-card),
  :deep(.canvasMenu),
  :deep(.balanceCard),
  :deep(.canvasControlsCard),
  .panelSwitcher,
  .cornerSearch,
  .toolMenu {
    background: color-mix(in srgb, var(--el-bg-color-overlay) 70%, transparent);
    backdrop-filter: blur(6px);
    border-color: var(--el-border-color-light);
    box-shadow: var(--el-box-shadow-light);
  }

  .canvasPanel {
    position: absolute;
    inset: 0;
    width: calc(100% - var(--agentWidth, 0px));
    container: canvasWorkspace / inline-size;

    &.backgroundPanel {
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
    }
  }

  .workspaceHeader {
    position: absolute;
    top: 15px;
    left: 15px;
    z-index: 6;
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: calc(50% - 112px);
    padding: 2px 5px;
    border-radius: 9px;
    background: var(--workspaceChromeSurface);

    .projectMenuTarget { min-width: 0; }

    @media (max-width: 640px) {
      right: 15px;
      max-width: none;
      align-items: flex-start;
      background: transparent;

      .projectMenuTarget { margin-top: 40px; }
    }
  }

  &.sideToolbar {
    .workspaceTools .bottomTools {
      display: contents;

      .toolMenu {
        position: absolute;
        top: 50%;
        left: 15px;
        z-index: 5;
        transform: translateY(-50%);

        .toolMenuContent {
          flex-direction: column;
        }
      }

      .agentButton {
        right: 15px;
        bottom: 15px;
        left: auto;
        z-index: 5;
      }
    }

    :deep(.menuExtension) {
      left: 54px;
      .assetLibrary { max-width: calc(100cqw - 84px); }
    }
  }

  &[data-agent-position="topRight"] {
    .workspaceTools .bottomTools .agentButton { top: 15px; bottom: auto; }
  }
  @container canvasWorkspace (min-width: 1041px) {
    &:has(.cornerSearch) :deep(.balanceMenuPanel),
    &[data-agent-position="topRight"]:has(.agentButton) :deep(.balanceMenuPanel) {
      right: 50px;
      max-width: calc(50% - 140px);
    }
  }

  @container workspaceTools (max-width: 390px) {
    &[data-agent-position="bottomRight"] .workspaceTools .bottomTools .agentButton { bottom: 65px; }
  }

  .workspaceTools {
    position: absolute;
    inset: 0;
    width: 100%;
    pointer-events: none;

    .cornerSearch {
      position: absolute;
      top: 15px;
      right: 15px;
      z-index: 5;
      pointer-events: auto;
    }

    .panelSwitcher {
      position: absolute;
      top: 15px;
      left: 50%;
      z-index: 5;
      transform: translateX(-50%);
      pointer-events: auto;
    }

    .agentButton {
      position: absolute;
      right: 15px;
      bottom: 13px;
      z-index: 5;
      pointer-events: auto;
    }
  }
}

.shortcutsMenu {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 2px 20px;
  max-height: min(72vh, 480px);
  overflow: auto;
  padding: 2px 0;

  .shortcutItem {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 7px 2px;
    border-bottom: 1px solid var(--el-border-color-lighter);

    &:last-child { border-bottom: 0; }

    .shortcutLabel {
      flex-shrink: 0;
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }

    .shortcutKeys {
      color: var(--el-text-color-primary);
      font-size: 12px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      text-align: right;
    }
  }
}

</style>
