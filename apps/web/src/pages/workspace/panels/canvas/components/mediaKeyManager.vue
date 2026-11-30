<template>
  <el-dialog :modelValue="true" title="密钥管理" width="min(780px, 94vw)" appendToBody :closeOnClickModal="false" :beforeClose="close">
    <div class="keyManager">
      <aside class="keyList">
        <el-button :icon="IconPlus" :disabled="saving" @click="switchGroup()">新建密钥</el-button>
        <el-input v-model="search" clearable placeholder="搜索名称或备注" />
        <button v-if="!exists" class="selected" type="button" disabled>
          <strong>{{ draft.name || "新密钥" }}</strong><small>未保存</small>
        </button>
        <button v-for="group in filtered" :key="group.id" type="button" :class="{ selected: draft.id === group.id }" :disabled="saving" @click="switchGroup(group)">
          <strong>{{ group.name }}</strong><small>{{ group.enabled ? '已启用' : '已隐藏' }} · {{ scopeLabels[group.scope ?? "media"] }}{{ group.models.length ? " · " + group.models.length + " 个模型" : "" }}</small>
        </button>
      </aside>
      <el-form class="keyForm" labelPosition="top" :disabled="saving">
        <el-form-item required label="密钥名称 / 分组"><el-input v-model="draft.name" maxlength="120" @input="customName = !!draft.name.trim()" /></el-form-item>
        <el-form-item required label="第三方供应商">
          <el-select :modelValue="draft.providerId" @update:modelValue="changeProvider">
            <el-option v-for="item in providers" :key="item.id" :label="item.label" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item :required="!draft.configured" label="API Key">
          <el-input v-model="draft.apiKey" type="password" :placeholder="draft.configured ? '****************' : '输入 API Key'" autocomplete="off" />
          <small v-if="originalProviderId && draft.providerId !== originalProviderId">保存后，此密钥将用于新供应商。也可以输入新的 API Key。</small>
        </el-form-item>
        <el-form-item label="模型范围">
          <el-select v-model="draft.scope" @change="draft.models = []">
            <el-option v-for="scope in scopes" :key="scope" :value="scope" :label="scopeLabels[scope]" :disabled="scope !== 'all' && scope !== 'media' && !providerModels.some(model => model.type === scope)" />
          </el-select>
        </el-form-item>
        <el-form-item label="指定模型（选填）">
          <el-select v-model="draft.models" multiple filterable clearable collapseTags collapseTagsTooltip placeholder="留空绑定该供应商在所选范围内的全部模型">
            <el-option v-for="model in models" :key="model.id" :label="model.label" :value="model.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="draft.note" type="textarea" :rows="2" maxlength="2000" /></el-form-item>
        <el-switch v-model="draft.enabled" activeText="启用" inactiveText="隐藏" />
      </el-form>
    </div>
    <template #footer>
      <el-button v-if="exists" :disabled="saving" type="danger" plain @click="remove">删除密钥</el-button>
      <el-button type="primary" :loading="saving" @click="persist(false)">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, onMounted, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { IconPlus } from "@tabler/icons-vue";
import type { MediaProvider } from "@toonflow/provider-web/types";
import { customProviders, saveSettings, settings } from "@/stores/settings";

const scopeLabels = { all: "全部模型", text: "文本模型", image: "图片模型", video: "视频模型", media: "全部媒体模型" };
type Scope = keyof typeof scopeLabels;
type KeyGroup = { id: string; name: string; providerId: string; apiKey?: string; configured?: boolean; scope?: Scope; models: string[]; enabled: boolean; note: string };
const emit = defineEmits<{ close: [] }>();
const groups = computed(() => (settings.value.mediaKeyGroups as KeyGroup[] | undefined) ?? []);
const mediaProviders = ref<MediaProvider[]>([]);
const providers = computed(() => {
  const catalog = new Map<string, { id: string; label: string; models: { id: string; label: string; type: string }[] }>();
  for (const item of mediaProviders.value) catalog.set(item.id, { id: item.id, label: item.label, models: item.models.filter(model => model.type !== "text") });
  for (const item of customProviders.value) {
    if (["toonflow", "tokengo"].includes(item.id.toLowerCase())) continue;
    const provider = catalog.get(item.id) ?? { id: item.id, label: item.label, models: [] };
    provider.models.push(...item.models.map(model => ({ ...model, type: "text" })));
    catalog.set(item.id, provider);
  }
  return [...catalog.values()];
});
const search = ref("");
const saving = ref(false);
const draft = ref(newDraft());
const customName = ref(false);
const originalProviderId = ref("");
const baseline = ref(JSON.stringify(draft.value));
const exists = computed(() => groups.value.some(group => group.id === draft.value.id));
const providerModels = computed(() => providers.value.find(item => item.id === draft.value.providerId)?.models ?? []);
const scopes = computed<Scope[]>(() => draft.value.scope === "media" ? ["all", "text", "image", "video", "media"] : ["all", "text", "image", "video"]);
const models = computed(() => {
  const scope = draft.value.scope;
  const matching = providerModels.value.filter(model => scope === "all" || (scope === "media" ? model.type !== "text" : model.type === scope));
  return [...new Map(matching.map(model => [model.id, model])).values()];
});
const filtered = computed(() => groups.value.filter(group => (group.name + " " + group.note).toLowerCase().includes(search.value.trim().toLowerCase())));

function newDraft(): KeyGroup {
  const names = new Set(groups.value.map(item => item.name));
  let index = 1;
  while (names.has("新密钥 " + index)) index++;
  return { id: "mediaKey" + crypto.randomUUID().replaceAll("-", ""), name: "新密钥 " + index, providerId: "", apiKey: "", scope: "all", models: [], enabled: false, note: "" };
}
function edit(group: KeyGroup) {
  customName.value = false;
  originalProviderId.value = group.configured ? group.providerId : "";
  draft.value = { ...group, scope: group.scope ?? "media", apiKey: "", models: [...group.models] };
  baseline.value = JSON.stringify(draft.value);
}
function changeProvider(id: string) {
  const previous = providers.value.find(item => item.id === draft.value.providerId);
  const provider = providers.value.find(item => item.id === id);
  if (provider && !customName.value && (!draft.value.providerId || draft.value.name === previous?.label.slice(0, 120))) draft.value.name = provider.label.slice(0, 120);
  draft.value.providerId = id;
  if (!provider?.models.some(model => draft.value.scope === "media" ? model.type !== "text" : model.type === draft.value.scope)) draft.value.scope = "all";
  draft.value.models = [];
}
async function canLeave() {
  if (saving.value) return false;
  if (JSON.stringify(draft.value) === baseline.value) return true;
  return ElMessageBox.confirm("放弃尚未保存的密钥设置？", "未保存的修改", { confirmButtonText: "放弃修改", cancelButtonText: "继续编辑" }).then(() => true, () => false);
}
async function switchGroup(group?: KeyGroup) {
  if (group?.id === draft.value.id || !await canLeave()) return;
  edit(group ?? newDraft());
}
async function close() {
  if (await canLeave()) emit("close");
}
onMounted(async () => {
  if (groups.value[0]) edit(groups.value[0]);
  try {
    const { data } = await axios.get<{ data: MediaProvider[] }>("/api/providers/media/list");
    mediaProviders.value = data.data.filter(item => !["tokengo", "toonflow"].includes(item.id.toLowerCase()) && item.models.some(model => model.type !== "text") && item.rules?.some(rule => rule.field === "apiKey"));
  } catch { ElMessage.error("读取第三方供应商失败"); }
});
async function remove() {
  if (!await ElMessageBox.confirm("删除这把密钥及其分组配置？", "删除密钥").then(() => true, () => false)) return;
  await persist(true);
}
async function persist(removing: boolean) {
  if (saving.value) return;
  if (!removing) {
    if (!draft.value.name.trim()) return ElMessage.warning("请填写密钥名称");
    if (!draft.value.providerId) return ElMessage.warning("请选择这把密钥所属的供应商");
    if (!draft.value.configured && !draft.value.apiKey?.trim()) return ElMessage.warning("请填写 API Key");
  }
  const group = { ...draft.value, name: draft.value.name.trim(), apiKey: draft.value.apiKey?.trim() || undefined, models: [...draft.value.models],
    previousProviderId: originalProviderId.value || undefined };
  saving.value = true;
  try {
    await saveSettings(current => {
      const entries = (current.mediaKeyGroups as KeyGroup[] | undefined) ?? [];
      const next = entries.filter(item => item.id !== group.id);
      if (!removing) next.splice(Math.max(0, entries.findIndex(item => item.id === group.id)), 0, group);
      return { mediaKeyGroups: next };
    });
    const saved = groups.value.find(item => item.id === group.id);
    if (!removing && !saved?.configured) throw new Error("服务未确认保存这把密钥，请检查当前服务版本及设置权限");
    search.value = "";
    edit(saved ?? newDraft());
    ElMessage.success(removing ? "密钥已删除" : "密钥已保存");
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const body = error.response?.data;
      ElMessage.error(Array.isArray(body?.data) && body.data.every((item: unknown) => typeof item === "string") ? body.data.join("；") : body?.message || "密钥配置保存失败");
    } else ElMessage.error(error instanceof Error ? error.message : "密钥配置保存失败");
  }
  finally { saving.value = false; }
}
</script>

<style scoped lang="scss">
.keyManager {
  display: grid;
  grid-template-columns: minmax(140px, 30%) minmax(0, 1fr);
  gap: 22px;
  .keyList {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-height: 55vh;
    overflow-y: auto;
    button.selected { background: var(--el-fill-color); }
    button:not(.el-button) {
      display: grid;
      gap: 4px;
      padding: 10px;
      text-align: start;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: inherit;
      cursor: pointer;
      &.selected, &:hover { background: var(--el-fill-color); }
      strong { overflow-wrap: anywhere; }
      small { color: var(--el-text-color-secondary); }
    }
  }
  .keyForm { min-width: 0; }
  @media (max-width: 560px) {
    grid-template-columns: 1fr;
    .keyList { max-height: 140px; }
  }
}
</style>
