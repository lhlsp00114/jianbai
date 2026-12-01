<template>
  <nodeSkeleton
    ref="skeleton"
    v-bind="nodeProps"
    :class="{ outpaintNode: outpaintVisible, layerSplitActive: layerSplit?.active }"
    :topVisible="node.selected && !superResolutionVisible && !outpaintVisible && editor?.mode !== 'smartEdit' && !layerSplit?.active"
    :bottomVisible="node.selected && (superResolutionVisible || lightingVisible || multiAngleVisible || outpaintVisible || editor?.mode === 'smartEdit')"
    :bottomWidth="superResolutionVisible ? 'max-content' : 660"
    contentPadding="2px"
    :resizeAspectRatio="previewUrl ? imagePreviewRatio : undefined"
    selectionFrame
    topWidth="max-content"
    fullscreenLabel="放大预览"
    :downloadUrl="previewUrl"
    :downloadName="outputFile?.url.split(/[\\/]/).at(-1)"
    @fullscreen="mediaHistoryRef?.openViewer()"
    :style="{ width: !outputFile && !data.rotationDraft ? `${emptyMediaCardWidth}px` : previewUrl && imageWidth ? `${imageWidth + 6}px` : undefined }">
    <template v-if="imageResolution" #titleMeta><span :title="`${imageResolution} 像素`" :aria-label="`图片分辨率：${imageResolution}`">{{ imageResolution }}</span></template>
    <template #contextActions><eagleMenuItem :file="outputFile" /></template>
    <template v-if="(editor?.mode && editor.mode !== 'smartEdit') || data.rotationDraft" #top><div ref="paintToolbar" /></template>
    <template #topActions>
      <el-button v-if="comparison && imagePreviewUrl" :icon="IconColumns2" text @click.stop="compareVisible = true">对比原图</el-button>
      <el-button :icon="IconSparkles" :disabled="uploading || layerSplit?.splitting || editor?.busy || lighting?.generating || multiAngle?.generating || panorama?.busy || !previewUrl || gridSplit?.splitting" text title="智能改图" aria-label="智能改图" @click.stop="startEditor('smartEdit')">智能改图</el-button>
      <el-button class="panoramaButton" :icon="IconPanoramaHorizontal" :disabled="uploading || layerSplit?.splitting || editor?.busy || lighting?.generating || multiAngle?.generating || gridSplit?.splitting || panorama?.busy || !previewUrl" text title="全景图" aria-label="全景图" @click.stop="panorama?.open($event)">全景图<icon-chevron-down class="menuChevron" :size="14" /></el-button>
      <el-button :icon="IconArrowsMaximize" :disabled="uploading || layerSplit?.splitting || editor?.busy || lighting?.generating || multiAngle?.generating || panorama?.busy || !previewUrl || gridSplit?.splitting || outpaintPrompt?.creating" text title="扩图" aria-label="扩图" @click.stop="openOutpaint">扩图</el-button>
      <el-button text :icon="superResolutionTool.icon" :disabled="toolsDisabled || toolDialog?.busy || !outputFile" @click.stop="superResolutionVisible = true">超清</el-button>
      <el-button :icon="IconSun" :disabled="uploading || layerSplit?.splitting || lighting?.generating || multiAngle?.generating || panorama?.busy || !previewUrl || gridSplit?.splitting" text title="打光" aria-label="打光" @click.stop="openLighting">打光</el-button>
      <el-button :icon="IconCameraRotate" :disabled="uploading || layerSplit?.splitting || lighting?.generating || multiAngle?.generating || panorama?.busy || !previewUrl || gridSplit?.splitting" text title="多角度" aria-label="多角度" @click.stop="openMultiAngle">多角度</el-button>
      <el-button :icon="IconLayoutGrid" :disabled="uploading || layerSplit?.splitting || lighting?.generating || multiAngle?.generating || panorama?.busy || !previewUrl" :loading="gridSplit?.splitting" text title="宫格切分" aria-label="宫格切分" @click.stop="gridSplit?.open($event)">宫格切分</el-button>
      <el-button text :disabled="uploading || editor?.busy || lighting?.generating || multiAngle?.generating || panorama?.busy || gridSplit?.splitting || !previewUrl" title="图层分离" aria-label="图层分离" @click.stop="layerSplit?.open()">图层分离</el-button>
      <imageEditMenu :loading="creatingRotation" :disabled="uploading || layerSplit?.splitting || editor?.busy || lighting?.generating || multiAngle?.generating || panorama?.busy || !previewUrl || gridSplit?.splitting" @rotate="createRotation(outputFile)" @crop="startEditor('crop')" @color="startEditor('color')" />
      <mediaToolMenu :tools="imageTools" :source="outputFile" sourceKind="image" :disabled="toolsDisabled || toolDialog?.busy"
        :actions="[{ id: 'collage', label: '拼图', icon: IconLayoutGrid, run: () => collage?.open() }]" @select="openTool" />
    </template>
    <template #topRightActions>
      <el-button :icon="IconPencil" :disabled="uploading || layerSplit?.splitting || lighting?.generating || multiAngle?.generating || panorama?.busy || !previewUrl || gridSplit?.splitting" text title="标记" aria-label="标记" @click.stop="startEditor('mark')" />
    </template>
    <div class="imageContent" :class="{ empty: !outputFile && !data.rotationDraft, outpainting: outpaintVisible, nopan: !outpaintVisible }" @click.self="editor?.exitSmartEdit()">
      <imageRotation
        v-if="data.rotationDraft"
        ref="rotationEditor"
        v-model="data.rotationDraft"
        :src="previewUrl"
        :toolbarTarget="paintToolbar"
        :save="saveRotation"
        @close="data.rotationDraft = undefined"
        @resize="resizeRotation" />
      <div v-else-if="previewUrl" ref="editorPreview" class="editorPreview" :style="{ visibility: outpaintVisible ? 'hidden' : undefined }">
        <imageEditor
          ref="editor"
          :src="previewUrl"
          :toolbarTarget="editor?.mode === 'smartEdit' ? smartEditToolbar : paintToolbar"
          :disabled="uploading || lighting?.generating || multiAngle?.generating || panorama?.busy"
          alt="节点图片"
          :focusOnDoubleClick="!skeleton?.documentTarget"
          @focus="skeleton?.focusNode()"
          @preview="mediaHistoryRef?.openViewer()"
          @load="resizeImage"
          @error="ElMessage.error('无法预览该图片')" />
      </div>
      <imageOutpaint v-if="outpaintVisible" ref="outpaintPrompt" :src="imagePreviewUrl" :target="outpaintTarget" :sourceWidth="imageNaturalWidth" :sourceHeight="imageNaturalHeight" :createDraft="createOutpaint" :disabled="uploading || editor?.busy || lighting?.generating || multiAngle?.generating || panorama?.busy || gridSplit?.splitting" @close="outpaintVisible = false" />
      <input ref="fileInput" class="fileInput" type="file" accept="image/*" aria-label="选择图片" :disabled="uploading || layerSplit?.splitting || lighting?.generating || multiAngle?.generating || panorama?.busy" @change="uploadImage" />
      <div v-if="task" class="taskProgress" role="status">
        <span>{{ task.text }}</span>
        <progress v-if="task.percent !== undefined" :value="task.percent" max="100" aria-label="图片处理进度" />
        <progress v-else aria-label="正在处理图片" />
      </div>
      <div v-else-if="!outputFile" class="emptyActions">
        <el-button
          class="nodrag nopan"
          :icon="IconUpload"
          text
          :loading="uploading"
          title="上传图片"
          aria-label="上传图片"
          @dblclick.stop
          @click.stop="fileInput?.click()">上传</el-button>
        <el-button
          v-if="files.pickAsset"
          class="nodrag nopan"
          :icon="IconFolder"
          text
          :disabled="uploading"
          title="从素材库选择图片"
          aria-label="从素材库选择图片"
          @dblclick.stop
          @click.stop="selectAsset">从素材库选择</el-button>
      </div>
      <mediaHistory
        ref="mediaHistoryRef"
        :hideControls="!node.selected || !outputFile || !!data.rotationDraft || !!editor?.mode || outpaintVisible"
        mediaType="image"
        inline
        replaceable
        :current="outputFile"
        :previewDisabled="!previewUrl"
        :disabled="uploading || layerSplit?.splitting || editor?.busy || lighting?.generating || multiAngle?.generating || panorama?.busy || gridSplit?.splitting"
        @select="outputs.image = { dataType: 'IMAGE', value: $event }"
        @upload="fileInput?.click()" />
    </div>
    <template v-if="superResolutionVisible || lightingVisible || multiAngleVisible || outpaintVisible || editor?.mode === 'smartEdit'" #bottom>
      <superResolutionBar v-if="superResolutionVisible" :disabled="toolsDisabled || toolDialog?.busy" @close="superResolutionVisible = false"
        @generate="choice => { toolDialog?.open(choice, true); superResolutionVisible = false; }" />
      <div v-else-if="lightingVisible" ref="lightingTarget" />
      <div v-else-if="multiAngleVisible" ref="multiAngleTarget" />
      <div v-else-if="outpaintVisible" ref="outpaintTarget" />
      <div v-else-if="editor?.mode === 'smartEdit'" class="smartEditArea">
        <div ref="smartEditToolbar" />
        <imageSmartEdit :editor="editor" :settings="{ model: data.model ?? '', size: data.size ?? '', ratio: data.ratio ?? '' }" :disabled="uploading" />
      </div>
    </template>
  </nodeSkeleton>
  <imageResultComparison v-if="comparison && compareVisible && imagePreviewUrl" :original="comparison.original" :result="imagePreviewUrl" @close="compareVisible = false" />
  <imageLayerSplit ref="layerSplit" :src="imagePreviewUrl" :source="outputFile" :target="editorPreview" :disabled="uploading || editor?.busy || lighting?.generating || multiAngle?.generating || panorama?.busy || gridSplit?.splitting" />
  <imageLighting v-if="lightingVisible" ref="lighting" :src="imagePreviewUrl" :source="outputFile" :target="lightingTarget" :disabled="uploading || gridSplit?.splitting" @close="lightingVisible = false" />
  <imageMultiAngle v-if="multiAngleVisible" ref="multiAngle" :src="imagePreviewUrl" :source="outputFile" :target="multiAngleTarget" :disabled="uploading || gridSplit?.splitting" @close="multiAngleVisible = false" />
  <imagePanorama ref="panorama" :src="imagePreviewUrl" :source="outputFile" :disabled="uploading || editor?.busy || lighting?.generating || multiAngle?.generating || gridSplit?.splitting" @open="openPanorama" />
  <imageGridSplit ref="gridSplit" :src="imagePreviewUrl" :disabled="uploading || layerSplit?.splitting || lighting?.generating || multiAngle?.generating || panorama?.busy" :active="node.selected" />
  <imageCollage ref="collage" />
  <mediaToolDialog ref="toolDialog" :file="outputFile" :src="imagePreviewUrl" :disabled="toolsDisabled" :run="(tool, context) => runImageTool(tool, context, ai.generateImage)" />
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { IconPhoto, IconUpload, IconFolder, IconLayoutGrid, IconPencil, IconSun, IconCameraRotate, IconPanoramaHorizontal, IconChevronDown, IconSparkles, IconArrowsMaximize, IconColumns2 } from "@tabler/icons-vue";
import { ElButton, ElMessage } from "element-plus";
import { nodeSkeleton, nodeTools, useNode, uploadNodeFile, z, type NodeHandle, type NodeMediaValue } from "@toonflow/nodes-scaffold/runtime";
import { getMediaMimeType } from "@toonflow/node-shared/mediaTypes";
import { emptyMediaCardWidth, getMediaPreviewSize } from "@toonflow/node-shared/mediaPreviewSize";
import imageCollage from "./components/imageCollage.vue";
import imageGridSplit from "./components/imageGridSplit.vue";
import imageLayerSplit from "./components/imageLayerSplit.vue";
import imageEditor from "./components/imageEditor.vue";
import imageResultComparison from "./components/imageResultComparison.vue";
import imageEditMenu from "./components/imageEditMenu.vue";
import imageLighting from "./components/imageLighting.vue";
import imagePanorama from "./components/imagePanorama.vue";
import imageMultiAngle from "./components/imageMultiAngle.vue";
import imageRotation from "./components/imageRotation.vue";
import imageSmartEdit from "./components/imageSmartEdit.vue";
import imageOutpaint from "./components/imageOutpaint.vue";
import type { OutpaintDraftInput } from "./imageOutpaint";
import { useImageRotation, type ImageRotation } from "./useImageRotation";
import mediaToolMenu from "@toonflow/node-shared/mediaToolMenu";
import mediaToolDialog from "@toonflow/node-shared/mediaToolDialog";
import { useMediaToolResult, type MediaToolSelection } from "@toonflow/node-shared/mediaTools";
import superResolutionBar from "./components/superResolutionBar.vue";
import { imageTools, runImageTool, superResolutionTool } from "./imageTools";
import mediaHistory from "@toonflow/node-shared/mediaHistory";
import eagleMenuItem from "@toonflow/node-shared/eagleMenuItem";

defineOptions({
  inheritAttrs: false,
  icon: IconPhoto,
  handles: [
    { id: "in", type: "target", dataType: "IMAGE", label: "来源图片" },
    { id: "image", type: "source", dataType: "IMAGE", label: "图片输出" },
  ] satisfies NodeHandle[],
});
const { node, nodeProps, outputs, nodeEvent, files, ai, updateNodeInternals } = useNode({
  label: "图片",
});
const fileInput = ref<HTMLInputElement>();
const { task } = useMediaToolResult(node.id, "image");
const data = computed(() => node.data as { rotationDraft?: ImageRotation; model?: string; size?: string; ratio?: string });
const compareVisible = ref(false);
const comparison = computed(() => {
  const pair = (node.data as { imageComparison?: { original?: NodeMediaValue; resultUrl?: string } }).imageComparison;
  if (outputFile.value && pair?.resultUrl === outputFile.value.url && pair.original?.url && pair.original.mimeType?.startsWith("image/")) return { original: pair.original };
});
const { createRotation, creatingRotation } = useImageRotation();
const rotationEditor = ref<InstanceType<typeof imageRotation>>();
const collage = ref<InstanceType<typeof imageCollage>>();
const gridSplit = ref<InstanceType<typeof imageGridSplit>>();
const layerSplit = ref<InstanceType<typeof imageLayerSplit>>();
const editorPreview = ref<HTMLElement>();
const editor = ref<InstanceType<typeof imageEditor>>();
const outpaintPrompt = ref<InstanceType<typeof imageOutpaint>>();
const outpaintTarget = ref<HTMLElement>();
const outpaintVisible = ref(false);
const paintToolbar = ref<HTMLElement>();
const lighting = ref<InstanceType<typeof imageLighting>>();
const superResolutionVisible = ref(false);
const lightingTarget = ref<HTMLElement>();
const lightingVisible = ref(false);
const multiAngle = ref<InstanceType<typeof imageMultiAngle>>();
const multiAngleTarget = ref<HTMLElement>();
const multiAngleVisible = ref(false);
const panorama = ref<InstanceType<typeof imagePanorama>>();
const uploading = ref(false);
const toolDialog = ref<InstanceType<typeof mediaToolDialog>>();
const toolsDisabled = computed(() => !!(uploading.value || data.value.rotationDraft || outpaintVisible.value || layerSplit.value?.active || editor.value?.busy || lighting.value?.generating || multiAngle.value?.generating || panorama.value?.busy || gridSplit.value?.splitting));
const skeleton = ref<InstanceType<typeof nodeSkeleton>>();
const mediaHistoryRef = ref<InstanceType<typeof mediaHistory>>();
const smartEditToolbar = ref<HTMLElement>();
const imageWidth = ref(0);
const imagePreviewRatio = ref<number>();
const imageResolution = ref("");
const imageNaturalWidth = ref(0);
const imageNaturalHeight = ref(0);

const outputFile = computed(() => outputs.value.image?.dataType === "IMAGE" ? outputs.value.image.value : undefined);
watch([() => node.selected, () => outputFile.value?.url], () => { superResolutionVisible.value = false; });
watch(outputFile, () => { compareVisible.value = false; });
watch(outputFile, () => { imageResolution.value = ""; imageWidth.value = imageNaturalWidth.value = imageNaturalHeight.value = 0; outpaintVisible.value = false; }, { flush: "sync" });
const previewUrl = files.useFileUrl(
  outputFile,
  (error) => showError(error, "图片读取失败")
);
const imagePreviewUrl = computed(() => editor.value?.previewSrc || previewUrl.value);

nodeEvent.on("save", reason => {
  // ACT: 普通保存不等待打光和多角度生成，后台任务继续由原画布实例承载。
  if ((reason === "reload" && editor.value?.mode === "smartEdit") || uploading.value || editor.value?.busy || rotationEditor.value?.busy || outpaintPrompt.value?.creating || panorama.value?.busy
    || layerSplit.value?.splitting || (reason === "reload" && (lighting.value?.generating || multiAngle.value?.generating))) throw new Error("图片处理中，请完成后再切换或刷新节点");
});
nodeEvent.on("delete", () => {
  if (editor.value?.mode === "smartEdit") throw new Error("请先退出智能改图，再删除图片节点");
  if (rotationEditor.value?.busy) throw new Error("图片正在保存，请稍后删除节点");
  if (uploading.value || editor.value?.busy || outpaintPrompt.value?.creating || lighting.value?.generating || multiAngle.value?.generating || panorama.value?.busy || layerSplit.value?.splitting) throw new Error("图片处理中，请稍后删除节点");
  uploading.value = true;
  return files.removeNodeFiles().finally(() => {
    uploading.value = false;
  });
});

nodeTools.register({
  name: "setImage",
  description: "选择工作区内已有的图片文件作为此节点的输出，path 使用工作区相对路径",
  parameters: z.strictObject({
    path: z.string().min(1).max(4096),
    mimeType: z.string().regex(/^image\/[a-zA-Z0-9.+-]+$/),
  }),
  async execute({ path, mimeType }, { signal }) {
    signal?.throwIfAborted();
    if (data.value.rotationDraft) throw new Error("请先保存或退出旋转与镜像");
    if (uploading.value || layerSplit.value?.splitting || editor.value?.busy || outpaintPrompt.value?.creating || lighting.value?.generating || multiAngle.value?.generating || panorama.value?.busy) throw new Error("图片处理中，请稍后重试");
    uploading.value = true;
    try {
      const content = await files.getWorkspaceFiles().read(path);
      signal?.throwIfAborted();
      if (!content.byteLength || content.byteLength > 100 * 1024 * 1024) throw new Error("图片不能为空且不能超过 100 MB");
      outputs.value.image = { dataType: "IMAGE", value: { url: path, mimeType } };
      return outputs.value.image;
    } finally {
      uploading.value = false;
    }
  },
});

async function resizeImage(event: Event) {
  const image = event.currentTarget as HTMLImageElement;
  if (!image.naturalWidth || !image.naturalHeight) return;
  imageResolution.value = `${image.naturalWidth} × ${image.naturalHeight}`;
  imageNaturalWidth.value = image.naturalWidth;
  imageNaturalHeight.value = image.naturalHeight;
  imageWidth.value = getMediaPreviewSize(image.naturalWidth, image.naturalHeight).width;
  imagePreviewRatio.value = image.naturalWidth / image.naturalHeight;
  await nextTick();
  updateNodeInternals();
}

async function resizeRotation(size: { width: number; height: number }) {
  imageResolution.value = `${size.width} × ${size.height}`;
  imageWidth.value = getMediaPreviewSize(size.width, size.height).width;
  imagePreviewRatio.value = size.width / size.height;
  await nextTick();
  updateNodeInternals();
}

async function saveRotation(file: File, signal: AbortSignal) {
  signal.throwIfAborted();
  if (!data.value.rotationDraft) throw new Error("请先进入旋转与镜像");
  const workspace = files.getWorkspaceFiles();
  const url = await uploadNodeFile(workspace, node.id, file);
  signal.throwIfAborted();
  outputs.value.image = { dataType: "IMAGE", value: { url, mimeType: "image/png" } };
  data.value.rotationDraft = undefined;
}

function openTool(choice: MediaToolSelection) {
  if (toolsDisabled.value || toolDialog.value?.busy || !outputFile.value) return;
  editor.value?.cancel();
  lightingVisible.value = false;
  multiAngleVisible.value = false;
  toolDialog.value?.open(choice);
}

function openPanorama() {
  outpaintVisible.value = false;
  editor.value?.cancel();
  lightingVisible.value = false;
  multiAngleVisible.value = false;
}

function openLighting() {
  if (uploading.value || layerSplit.value?.splitting || editor.value?.busy || lighting.value?.generating || multiAngle.value?.generating || panorama.value?.busy || gridSplit.value?.splitting || !previewUrl.value) return;
  editor.value?.cancel();
  outpaintVisible.value = false;
  multiAngleVisible.value = false;
  lightingVisible.value = true;
}

function openMultiAngle() {
  if (uploading.value || layerSplit.value?.splitting || editor.value?.busy || lighting.value?.generating || multiAngle.value?.generating || panorama.value?.busy || gridSplit.value?.splitting || !previewUrl.value) return;
  editor.value?.cancel();
  outpaintVisible.value = false;
  lightingVisible.value = false;
  multiAngleVisible.value = true;
}

function startEditor(mode: "mark" | "smartEdit" | "crop" | "color") {
  if (uploading.value || layerSplit.value?.splitting || editor.value?.busy || lighting.value?.generating || multiAngle.value?.generating || panorama.value?.busy || gridSplit.value?.splitting) return;
  lightingVisible.value = false;
  multiAngleVisible.value = false;
  outpaintVisible.value = false;
  editor.value?.start(mode);
}

function openOutpaint() {
  if (uploading.value || layerSplit.value?.splitting || editor.value?.busy || lighting.value?.generating || multiAngle.value?.generating || panorama.value?.busy || gridSplit.value?.splitting || !previewUrl.value) return;
  editor.value?.cancel();
  lightingVisible.value = false;
  multiAngleVisible.value = false;
  outpaintVisible.value = true;
}


async function createOutpaint(input: OutpaintDraftInput, signal: AbortSignal) {
  if (!editor.value) throw new Error("请先等待图片加载完成");
  return editor.value.createOutpaint(input, signal);
}

function uploadImage(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (file) void setImageFile(file);
}

async function selectAsset() {
  const file = await files.pickAsset?.("image");
  if (file) await setImageFile(file);
}

async function setImageFile(file: File) {
  if (data.value.rotationDraft || editor.value?.mode === "smartEdit" || uploading.value || layerSplit.value?.splitting || editor.value?.busy || lighting.value?.generating || multiAngle.value?.generating || panorama.value?.busy) return;
  const mimeType = getMediaMimeType(file);
  if (!mimeType.startsWith("image/")) return void ElMessage.error("请选择图片文件");
  if (!file.size || file.size > 100 * 1024 * 1024) return void ElMessage.error("图片不能为空且不能超过 100 MB");
  uploading.value = true;
  try {
    const url = await files.uploadFile(file);
    // ACT: 复制节点可能仍引用旧图片，替换输出不删除共享文件。
    outputs.value.image = { dataType: "IMAGE", value: { url, mimeType } };
  } catch (error) {
    showError(error, "图片替换失败");
  } finally {
    uploading.value = false;
  }
}

function showError(error: unknown, fallback: string) {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
  ElMessage.error(message || (error instanceof Error ? error.message : fallback));
}
</script>

<style scoped lang="scss">
.panoramaButton {
  &[aria-expanded="true"] .menuChevron { transform: rotate(180deg); }
}

:global(.nodeSkeleton.layerSplitActive) {
  pointer-events: none;
}

:global(.nodeSkeleton.layerSplitActive > .titleBar),
:global(.nodeSkeleton.layerSplitActive > .topSlot),
:global(.nodeSkeleton.layerSplitActive > .bottomSlot),
:global(.nodeSkeleton.layerSplitActive > .cardContainer > .nodeHandle),
:global(.nodeSkeleton.layerSplitActive > .cardContainer > .resizeCorner) { visibility: hidden !important; }

.imageContent {
  position: relative;
  min-height: 144px;

  .editorPreview { position: relative; width: 100%; height: 100%; }

  .nodeSkeleton.resized & {
    height: 100%;
    min-height: 0;
  }

  &.empty {
    .nodeSkeleton:not(.resized) & { min-height: 234px; }
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .taskProgress {
    display: grid;
    justify-items: center;
    gap: 10px;
    width: 65%;
    font-size: 13px;
    color: var(--el-text-color-secondary);
    progress { width: 100%; height: 6px; accent-color: var(--el-color-primary); }
  }

  .emptyActions {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;

    .el-button { margin: 0; }
  }

  .fileInput {
    display: none;
  }
}

.smartEditArea { display: grid; justify-items: center; gap: 8px; }
</style>
