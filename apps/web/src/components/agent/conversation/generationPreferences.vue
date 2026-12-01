<template>
  <el-popover trigger="click" placement="top" :width="480" :showArrow="false" :popperStyle="{ maxWidth: 'calc(100vw - 24px)', borderRadius: '14px', padding: '16px' }" @show="loadModels">
    <template #reference>
      <el-button text circle :disabled="disabled" aria-label="生成偏好" title="生成偏好"><icon-adjustments-horizontal :size="17" /></el-button>
    </template>
    <div class="preferenceFields">
      <header><strong>生成偏好</strong><label>自动 <el-switch v-model="automatic[kind]" size="small" :aria-label="kind === 'image' ? '自动选择图片参数' : '自动选择视频参数'" /></label></header>
      <div class="mediaTabs">
        <button v-for="tab in kinds" :key="tab" type="button" :aria-pressed="kind === tab" @click="kind = tab">{{ tab === 'image' ? '图片' : '视频' }}</button>
      </div>
      <section v-for="group in groups" :key="group.field">
        <h4>{{ group.label }}</h4>
        <div :class="group.field === 'ratio' ? 'ratioGrid' : 'choiceRow'">
          <button v-for="value in group.values" :key="value" type="button" :aria-pressed="(settings[kind][group.field] || '') === value" :disabled="automatic[kind]" @click="choose(group.field, value)">
            <i v-if="group.field === 'ratio'" :class="{ smartRatio: !value }" :style="ratioStyle(value)" aria-hidden="true" />
            {{ value ? (group.field === 'duration' ? value + ' 秒' : value) : (group.field === 'ratio' ? '智能' : '默认') }}
          </button>
        </div>
      </section>
      <section>
        <h4>模型选择</h4>
        <modelSelect :modelValue="selection[kind]" :loading="loading" :teleported="true" :aria-label="kind === 'image' ? '图片模型' : '视频模型'" placeholder="选择模型" @update:modelValue="selectModel">
          <el-option v-for="model in models.filter(item => item.type === kind)" :key="getNodeModelKey(model)" :value="getNodeModelKey(model)" :label="model.label">
            <modelLabel :label="model.label" :providerId="model.providerId" :providerLabel="model.providerLabel" :modelId="model.modelId" />
          </el-option>
        </modelSelect>
      </section>
    </div>
  </el-popover>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { IconAdjustmentsHorizontal } from "@tabler/icons-vue";
import { ElMessage } from "element-plus";
import { findNodeModel, getNodeModelIdentity, getNodeModelKey, readNodeModels, type NodeMediaModel } from "@toonflow/nodes-scaffold/nodeAi";
import modelLabel from "@toonflow/node-shared/modelLabel";
import modelSelect from "@toonflow/node-shared/modelSelect";

defineProps<{ disabled: boolean }>();
const kinds = ["image", "video"] as const;
type Kind = typeof kinds[number];
type Field = "ratio" | "size" | "resolution" | "duration";
const kind = ref<Kind>("image");
const automatic = reactive({ image: true, video: true });
const settings = reactive<Record<Kind, Partial<Record<Field, string>>>>({ image: {}, video: {} });
const selection = reactive({ image: "", video: "" });
const models = ref<NodeMediaModel[]>([]);
const loading = ref(false);
const groups = computed(() => optionsFor(kind.value));

function optionsFor(type: Kind) {
  const model = findNodeModel(models.value.filter(item => item.type === type), selection[type]);
  const result: { field: Field; label: string; values: string[] }[] = [];
  function add(field: Field, label: string, values: string[]) {
    if (values.length) result.push({ field, label, values: ["", ...new Set(values.filter(value => value && value !== "auto"))] });
  }
  if (!model) return result;
  if (type === "image") {
    add("ratio", "画面比例", model.imageRatios ?? []);
    add("size", "清晰度", model.imageSizes ?? []);
  } else {
    const variants = model.videoVariants?.length ? model.videoVariants : [model];
    const rows = variants.flatMap(variant => (variant.durationResolutionMap ?? []).map(row => ({
      ...row, ratios: row.imageRatios ?? variant.imageRatios ?? model.imageRatios ?? [],
    })));
    add("ratio", "画面比例", rows.length ? rows.flatMap(row => row.ratios) : model.imageRatios ?? []);
    const matching = rows.filter(row => !settings.video.ratio || !row.ratios.length || row.ratios.includes(settings.video.ratio));
    add("resolution", "分辨率", matching.flatMap(row => row.resolution));
    add("duration", "视频时长", matching.filter(row => !settings.video.resolution || row.resolution.includes(settings.video.resolution)).flatMap(row => row.duration.map(String)));
  }
  return result;
}

function choose(field: Field, value: string) {
  settings[kind.value][field] = value;
  if (kind.value === "video") {
    for (const key of ["resolution", "duration"] as const) {
      if (!optionsFor("video").find(group => group.field === key)?.values.includes(settings.video[key] ?? "")) delete settings.video[key];
    }
  }
}

function selectModel(key: string) {
  selection[kind.value] = key;
  settings[kind.value] = {};
  automatic[kind.value] = false;
}

function ratioStyle(value: string) {
  const [w, h] = value.split(":").map(Number);
  if (!w || !h) return;
  return { width: `${20 * Math.min(1, w / h)}px`, height: `${20 * Math.min(1, h / w)}px` };
}

async function loadModels() {
  if (loading.value) return;
  loading.value = true;
  try {
    models.value = await readNodeModels<NodeMediaModel>("media");
    for (const kind of kinds) {
      const selected = findNodeModel(models.value.filter(model => model.type === kind), selection[kind]);
      if (selected) selection[kind] = getNodeModelKey(selected);
      else if (automatic[kind]) {
        const first = models.value.find(model => model.type === kind);
        selection[kind] = first ? getNodeModelKey(first) : "";
        automatic[kind] = true;
        settings[kind] = {};
      }
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "读取媒体模型失败");
  } finally {
    loading.value = false;
  }
}

function getPreferences() {
  const preferences: Partial<Record<typeof kinds[number], ReturnType<typeof getNodeModelIdentity>>> = {};
  for (const kind of kinds) {
    if (automatic[kind] || !selection[kind]) continue;
    // 即使目录更新后模型下架，也保留手选标识，让执行端明确报错。
    const [providerId, modelId] = JSON.parse(selection[kind]) as [string, string];
    const parameters: Partial<Record<Field, string | number>> = {};
    for (const [field, value] of Object.entries(settings[kind])) {
      if (value) parameters[field as Field] = field === "duration" ? Number(value) : value;
    }
    preferences[kind] = { providerId, modelId, ...parameters };
  }
  return Object.keys(preferences).length ? preferences : undefined;
}
defineExpose({ getPreferences });
</script>

<style scoped lang="scss">
.preferenceFields {
  display: grid;
  gap: 16px;
  max-height: min(580px, 72vh);
  overflow-y: auto;
  color: var(--el-text-color-primary);
  header, header label { display: flex; align-items: center; gap: 8px; }
  header { justify-content: space-between; }
  header label, h4 { color: var(--el-text-color-secondary); font-size: 12px; font-weight: 500; }
  h4 { margin: 0 0 7px; }
  button {
    font: inherit; font-size: 12px; color: var(--el-text-color-regular); background: var(--el-fill-color-light);
    border: 1px solid transparent; border-radius: 6px; padding: 5px 10px; cursor: pointer;
    &[aria-pressed="true"], &:hover:enabled { color: var(--el-text-color-primary); background: var(--el-fill-color-dark); border-color: var(--el-border-color); }
    &:disabled { opacity: .55; cursor: default; }
  }
  .mediaTabs { display: flex; padding: 3px; border-radius: 8px; background: var(--el-fill-color-light);
    button { flex: 1; background: transparent; }
  }
  .ratioGrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 5px;
    button { display: grid; grid-template-rows: 22px auto; justify-items: center; align-items: center; padding: 7px 2px; }
    i { display: block; border: 1px solid currentColor; border-radius: 2px; box-sizing: border-box; }
    .smartRatio { width: 16px; height: 16px; border-style: dashed; }
  }
  .choiceRow { display: flex; flex-wrap: wrap; gap: 5px; }
}
</style>
