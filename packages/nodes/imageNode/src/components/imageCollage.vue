<template>
  <teleport v-if="active && flow.vueFlowRef.value" :to="flow.vueFlowRef.value">
    <section class="collagePanel nodrag nopan nowheel" aria-label="拼图" @pointerdown.stop @mousedown.stop @click.stop @dblclick.stop @wheel.stop @keydown.stop @keyup.stop>
      <header><strong>拼图</strong><el-button text :disabled="saving" @click="close">取消</el-button></header>
      <p>点击画布图片，按选择顺序排列。再次点击可移除。</p>
      <div class="collagePreview">
        <div class="previewSheet" :style="{ aspectRatio: layout.width + ' / ' + layout.height }">
        <button v-for="({ item, x, y, width, height }, index) in layout.cells" :key="item.id" type="button" :disabled="busy"
          :style="{ left: x / layout.width * 100 + '%', top: y / layout.height * 100 + '%', width: width / layout.width * 100 + '%', height: height / layout.height * 100 + '%' }"
          :aria-label="'移除第 ' + (index + 1) + ' 张图片'" @click="remove(item)">
          <img v-if="item.preview" :src="item.preview" alt="" @load="readRatio(item, $event)" @error="rejectImage(item)" /><span>{{ index + 1 }}</span>
        </button>
        </div>
      </div>
      <footer>
        <label>列数 <el-input-number v-model="preferredColumns" :min="1" :max="Math.max(2, items.length)" :precision="0" controlsPosition="right" :disabled="busy" /></label>
        <el-button :loading="busy" :disabled="items.length < 2 || items.some(item => !item.ratio)" @click="compose">合成 {{ items.length }} 张</el-button>
      </footer>
    </section>
  </teleport>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, reactive, ref, watch } from "vue";
import { useNode, useVueFlow } from "@vue-flow/core";
import { ElButton, ElInputNumber, ElMessage } from "element-plus";
import { uploadNodeFile, useNodeFiles } from "@toonflow/nodes-scaffold/runtime";
import { showNodeError } from "@toonflow/node-shared/showNodeError";
import { getMediaPreviewSize } from "@toonflow/node-shared/mediaPreviewSize";

type Tile = { id: string; preview: string; ratio: number };
const flow = useVueFlow();
const { node } = useNode();
const files = useNodeFiles();
const getCanvas = inject<() => { id: string } | undefined>("canvas");
const batchHistory = inject<(action: () => Promise<void>) => Promise<void>>("batchCanvasHistory", action => action());
const active = ref(false);
const busy = ref(false);
const saving = ref(false);
const preferredColumns = ref(2);
const items = ref<Tile[]>([]);
const columns = computed(() => Math.max(1, Math.min(items.value.length, preferredColumns.value || 2)));
const layout = computed(() => {
  const rows = [];
  let relativeHeight = 0;
  for (let start = 0; start < items.value.length; start += columns.value) {
    const tiles = items.value.slice(start, start + columns.value);
    const ratio = tiles.reduce((sum, tile) => sum + (tile.ratio || 1), 0);
    rows.push({ tiles, ratio });
    relativeHeight += 1 / ratio;
  }
  const width = Math.max(1, Math.floor(Math.min(4096, 4096 / relativeHeight, 1024 * columns.value)));
  const cells = [];
  let top = 0;
  let bottom = 0;
  for (const { tiles, ratio } of rows) {
    bottom += width / ratio;
    const rowEnd = Math.max(top + 1, Math.round(bottom));
    let left = 0;
    let cumulativeRatio = 0;
    for (const item of tiles) {
      cumulativeRatio += item.ratio || 1;
      const right = Math.round(width * cumulativeRatio / ratio);
      cells.push({ item, x: left, y: top, width: right - left, height: rowEnd - top });
      left = right;
    }
    top = rowEnd;
  }
  return { width, height: Math.max(1, top), cells };
});
let session: AbortController | undefined;
let element: HTMLElement | undefined;

function remove(item: Tile) {
  items.value = items.value.filter(tile => tile !== item);
  if (item.preview) URL.revokeObjectURL(item.preview);
}

function readRatio(item: Tile, event: Event) {
  const image = event.currentTarget as HTMLImageElement;
  item.ratio = image.naturalWidth / image.naturalHeight;
}

function rejectImage(item: Tile) {
  if (!items.value.includes(item)) return;
  remove(item);
  ElMessage.error("无法读取这张图片");
}

async function toggle(id: string) {
  const previous = items.value.find(item => item.id === id);
  if (previous) return remove(previous);
  const output = flow.findNode(id)?.data.outputs?.image;
  if (output?.dataType !== "IMAGE" || !output.value?.url) return;
  const tile = reactive({ id, preview: "", ratio: 0 });
  items.value.push(tile);
  try {
    const bytes = await files.getWorkspaceFiles().read(output.value.url);
    if (items.value.includes(tile)) tile.preview = URL.createObjectURL(new Blob([bytes], { type: output.value.mimeType }));
  } catch (error) {
    if (!items.value.includes(tile)) return;
    remove(tile);
    showNodeError(error, "读取拼图素材失败");
  }
}

function pick(event: MouseEvent) {
  if (event.button !== 0 || !(event.target instanceof Element)) return;
  const id = event.target.closest<HTMLElement>(".vue-flow__node")?.dataset.id;
  if (!id) return;
  event.stopImmediatePropagation();
  event.preventDefault();
  if (!busy.value && event.type === "click") void toggle(id);
}

function close() {
  session?.abort();
  session = undefined;
  element?.classList.remove("pickingReference");
  element = undefined;
  items.value.forEach(item => URL.revokeObjectURL(item.preview));
  items.value = [];
  active.value = false;
  busy.value = false;
  saving.value = false;
}

function open() {
  const root = flow.vueFlowRef.value;
  if (!root || root.classList.contains("pickingReference")) return;
  session = new AbortController();
  element = root;
  root.classList.add("pickingReference");
  const options = { capture: true, signal: session.signal };
  for (const event of ["pointerdown", "mousedown", "click", "dblclick"] as const) root.addEventListener(event, pick, options);
  window.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.stopImmediatePropagation();
      if (!saving.value) close();
    }
  }, options);
  preferredColumns.value = 2;
  active.value = true;
  void toggle(node.id);
}

watch(() => getCanvas?.()?.id, close, { flush: "sync" });
onBeforeUnmount(close);
defineExpose({ open });

async function compose() {
  if (!session || busy.value || items.value.length < 2) return;
  if (!flow.nodeTypes?.value?.["remote-imageNode"]) return void ElMessage.error("请先启用图片节点");
  const signal = session.signal;
  const sheet = layout.value;
  const canvas = document.createElement("canvas");
  busy.value = true;
  try {
    const workspace = files.getWorkspaceFiles();
    if (sheet.height > 4096 || sheet.cells.some(cell => cell.width < 1)) throw new Error("图片比例或数量超出拼图尺寸，请调整列数或减少图片");
    canvas.width = sheet.width;
    canvas.height = sheet.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("无法创建拼图画布");
    for (const cell of sheet.cells) {
      const image = new Image();
      image.src = cell.item.preview;
      await image.decode();
      signal.throwIfAborted();
      context.drawImage(image, cell.x, cell.y, cell.width, cell.height);
    }
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("无法导出拼图")), "image/png"));
    signal.throwIfAborted();
    const id = crypto.randomUUID();
    saving.value = true;
    const url = await uploadNodeFile(workspace, id, new File([blob], "拼图.png", { type: "image/png" }));
    await batchHistory(async () => {
      signal.throwIfAborted();
      if (flow.findNode(node.id) !== node) throw new Error("来源节点已变化，请重新拼图");
      const size = getMediaPreviewSize(sheet.width, sheet.height);
      const x = node.computedPosition.x + node.dimensions.width + 24;
      let y = node.computedPosition.y;
      const nearby = flow.getNodes.value.filter(other => !other.hidden && other.computedPosition.x < x + size.width + 6
        && other.computedPosition.x + other.dimensions.width > x);
      for (const other of nearby.sort((left, right) => left.computedPosition.y - right.computedPosition.y)) {
        const bottom = other.computedPosition.y + other.dimensions.height + 24;
        if (y < bottom && y + size.height + 30 > other.computedPosition.y) y = bottom;
      }
      flow.addNodes([{ id, type: "remote-imageNode", position: { x, y },
        data: { label: "拼图", outputs: { image: { dataType: "IMAGE", value: { url, mimeType: "image/png" } } } } }]);
    });
    if (!signal.aborted) close();
  } catch (error) {
    if (!signal.aborted) showNodeError(error, "拼图失败");
  } finally {
    canvas.width = canvas.height = 0;
    if (!signal.aborted) {
      busy.value = false;
      saving.value = false;
    }
  }
}
</script>

<style scoped lang="scss">
.collagePanel {
  position: absolute;
  z-index: 1000;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  width: min(320px, 90%);
  padding: 12px 16px;
  border: 1px solid var(--el-border-color);
  border-radius: 12px;
  background: var(--el-bg-color-overlay);
  color: var(--el-text-color-primary);
  cursor: default;
  header, footer { display: flex; align-items: center; justify-content: space-between; }
  p { margin: 4px 0 10px; color: var(--el-text-color-secondary); font-size: 12px; }
  .collagePreview {
    max-height: 28vh; overflow: auto; margin-bottom: 10px;
    .previewSheet { position: relative; width: 100%; }
    button { position: absolute; padding: 0; border: 0; background: transparent; cursor: pointer; overflow: hidden; }
    img { display: block; width: 100%; height: 100%; }
    span { position: absolute; top: 2px; left: 2px; padding: 0 3px; background: #0009; color: white; font-size: 11px; }
  }
  footer .el-input-number { width: 72px; }
}
</style>
