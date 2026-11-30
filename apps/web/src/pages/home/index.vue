<template>
  <div class="home" :class="{ sidebarCollapsed }" :inert="creating || opening || workspaceStore.projectLoadingVisible">
    <aside id="homeSidebar" class="homeSidebar" aria-label="首页侧栏">
      <div class="sidebarHeader">
        <div class="sidebarBrand">
          <el-image class="sidebarLogo" :src="logoUrl" fit="contain" alt="见白" />
          <span class="brandName">见白</span>
        </div>
        <button class="sidebarToggle" type="button" :aria-label="sidebarCollapsed ? '展开侧栏' : '收起侧栏'" :title="sidebarCollapsed ? '展开侧栏' : '收起侧栏'" :aria-expanded="!sidebarCollapsed" aria-controls="homeSidebar" @click="sidebarCollapsed = !sidebarCollapsed">
          <icon-layout-sidebar-left-expand v-if="sidebarCollapsed" :size="18" aria-hidden="true" />
          <icon-layout-sidebar-left-collapse v-else :size="18" aria-hidden="true" />
        </button>
      </div>
      <nav class="sidebarNav" aria-label="首页导航">
        <button v-for="section in homeSections" :key="section.id" class="sidebarItem" :class="{ active: activeSection === section.id }" type="button" :aria-current="activeSection === section.id ? 'location' : undefined" :title="translate(section.label) + (section.beta ? ' Beta' : '')" @click="scrollToSection(section.id)">
          <span v-if="section.id === 'photoCraft'" class="psIcon" aria-hidden="true">Ps</span>
          <component v-else :is="section.icon" :size="18" aria-hidden="true" />
          <span class="sidebarText">{{ translate(section.label) }}<span v-if="section.beta" class="betaBadge"> Beta</span></span>
        </button>
        <hr v-if="currentUser?.role !== 'user'" class="sidebarDivider" />
        <button v-if="currentUser?.role !== 'user'" class="sidebarItem" :class="{ active: assetsVisible }" type="button" aria-label="素材库" title="素材库" aria-haspopup="dialog" :aria-expanded="assetsVisible" @click="assetsVisible = true">
          <icon-library-photo :size="18" aria-hidden="true" />
          <span class="sidebarText">素材库</span>
        </button>
      </nav>
      <div class="sidebarFooter">
        <button v-if="!publicWeb" class="sidebarItem deviceButton" :class="{ connected: deviceHubEnabled || mobileConnection.online === true }" type="button" :aria-label="mobileConnectionLabel" :title="mobileConnectionLabel" @click="mobileConnectVisible = true">
          <span class="sidebarIcon">
            <component :is="deviceHubEnabled || mobileConnection.mode === 'remote' ? IconDeviceDesktop : IconQrcode" :size="18" aria-hidden="true" />
            <span v-if="deviceHubEnabled || mobileConnection.online === true" class="connectionDot" />
          </span>
          <span class="sidebarText">{{ mobileConnectionLabel }}</span>
        </button>
        <button class="sidebarItem" type="button" :aria-label="hasDesktopUpdate ? '设置，有新版本可用' : '设置'" :title="hasDesktopUpdate ? '设置，有新版本可用' : '设置'" @click="settingsVisible = true">
          <span class="sidebarIcon">
            <icon-settings :size="18" aria-hidden="true" />
            <span v-if="hasDesktopUpdate" class="updateDot" />
          </span>
          <span class="sidebarText">设置</span>
        </button>
        <a class="sidebarItem githubLink" href="https://github.com/lhlsp00114/jianbai" target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub">
          <icon-brand-github :size="18" aria-hidden="true" />
          <span class="sidebarText">GitHub</span>
        </a>
      </div>
    </aside>
    <main v-show="activeSection === 'tools'" class="pageScroll toolPage" aria-label="工具">
      <section v-show="!oriPatchVisible" class="toolCatalog" aria-labelledby="toolCatalogTitle">
        <h1 id="toolCatalogTitle">工具</h1>
        <button class="toolCard" type="button" @click="openOriPatch">
          <span class="toolIcon"><icon-photo :size="22" aria-hidden="true" /></span>
          <span class="toolInfo">
            <strong>改图细节还原</strong>
            <span>保留 AI 修改区域，找回原图的清晰细节</span>
          </span>
          <icon-chevron-right class="toolArrow" :size="18" aria-hidden="true" />
        </button>
      </section>
      <section v-if="oriPatchOpened" v-show="oriPatchVisible" class="toolWorkspace" aria-label="改图细节还原">
        <header class="toolHeader">
          <el-button text circle :icon="IconArrowLeft" aria-label="返回工具列表" title="返回工具列表" @click="oriPatchVisible = false" />
          <strong>改图细节还原</strong>
        </header>
        <iframe class="toolFrame" src="/tools/oripatch/index.html" title="改图细节还原" />
      </section>
    </main>
    <photoCraft v-if="photoCraftOpened" v-model:dirty="photoCraftDirty" :class="{ backgroundEditor: activeSection !== 'photoCraft' }" :inert="activeSection !== 'photoCraft'" :aria-hidden="activeSection !== 'photoCraft'" />
    <el-scrollbar v-if="activeSection === 'trumanMap'" class="pageScroll">
      <div class="pageBody">
        <el-main class="pageContent">
          <trumanMapPage />
        </el-main>
      </div>
    </el-scrollbar>
    <el-scrollbar v-show="!['tools', 'photoCraft', 'trumanMap'].includes(activeSection)" ref="pageScroll" class="pageScroll" @scroll="updateActiveSection">
      <div class="pageBody">
        <el-main class="pageContent">
          <section v-show="!projectSectionVisible" class="creationPanel" data-home-section="home" aria-label="创建项目">
            <div class="brand">
              <el-image class="brandLogo" :src="logoUrl" fit="contain" alt="见白" />
              <h1>今天要做点什么？</h1>
            </div>
            <div class="promptArea">
              <el-card class="promptCard" :class="{ draggingAttachments }" shadow="never" @dragenter.capture="dragEnterAttachments" @dragover.capture="dragOverAttachments" @dragleave.capture="dragLeaveAttachments" @drop.capture="dropAttachments">
                <div v-if="draggingAttachments" class="attachmentDropOverlay" role="status" aria-live="polite">
                  <icon-paperclip :size="20" aria-hidden="true" />
                  <strong>松开添加附件</strong>
                  <span>图片、视频、文档或代码文件</span>
                </div>
                <input ref="attachmentInput" type="file" :accept="attachmentAccept" multiple hidden :disabled="creating || opening" @change="selectAttachments" />
                <attachmentList v-if="promptAttachments.length" class="promptAttachments" :attachments="promptAttachments" removable restorable :disabled="creating || opening" @remove="promptAttachments.splice($event, 1)" @restore="restoreAttachment" />
                <el-input ref="promptInput" v-model="prompt" type="textarea" :autosize="{ minRows: 2, maxRows: 8 }" resize="none" :disabled="creating || opening" :placeholder="promptPlaceholder" aria-label="创作描述" @paste.capture="pasteAttachments" />
                <template #footer>
                  <div class="composerFooter">
                    <div class="composerTools">
                      <el-button class="attachmentButton" text circle :icon="IconPaperclip" :disabled="creating || opening" aria-label="添加附件" title="添加附件" @click="attachmentInput?.click()" />
                      <workspacePicker ref="promptWorkspacePicker" v-model="workspaceDirectory" :disabled="creating || opening" />
                    </div>
                    <div class="sendActions">
                      <modelPopover v-model="selectedModel" v-model:reasoningEffort="reasoningEffort" class="modelSelect" :disabled="creating || opening" />
                      <el-button class="sendButton" type="primary" :circle="!!workspaceDirectory" :icon="workspaceDirectory ? IconArrowUp : IconFolder" :loading="creating" :disabled="creating || opening" :aria-label="workspaceDirectory ? '发送' : '选择工作目录'" @click="workspaceDirectory ? createProject() : promptWorkspacePicker?.chooseDirectory()">
                        <template v-if="!workspaceDirectory" #default>选择工作目录</template>
                      </el-button>
                    </div>
                  </div>
                </template>
              </el-card>
              <p v-if="!workspaceDirectory" class="workspaceHint" role="status">请先选择一个空文件夹作为工作目录，画布和素材会保存在这里。</p>
            </div>
          </section>
          <section class="projectList" :class="{ compactProjects: !projectSectionVisible }" data-home-section="projects" aria-labelledby="projectListTitle">
            <h2 id="projectListTitle" class="projectTabs">
              <button type="button" :class="{ active: projectFilter === 'all' }" :aria-pressed="projectFilter === 'all'" aria-controls="projectListContent" @click="scrollToSection('projects')">全部</button>
              <button v-if="activeSection !== 'infiniteComic'" type="button" :class="{ active: projectFilter === 'infiniteCanvas' }" :aria-pressed="projectFilter === 'infiniteCanvas'" aria-controls="projectListContent" @click="scrollToSection('infiniteCanvas')">无限画布</button>
              <button v-if="activeSection !== 'infiniteCanvas'" type="button" :class="{ active: projectFilter === 'infiniteComic' }" :aria-pressed="projectFilter === 'infiniteComic'" aria-controls="projectListContent" @click="scrollToSection('infiniteComic')">无限漫画</button>
              <button type="button" :class="{ active: projectFilter === 'team' }" :aria-pressed="projectFilter === 'team'" aria-controls="projectListContent" @click="scrollToSection('team')">团队项目</button>
              <el-button v-if="!projectSectionVisible" class="compactLaunch" text :icon="IconPlus" :loading="creating || relocationPicker?.selecting" :disabled="creating || opening || relocationPicker?.selecting" title="选择空文件夹新建，或打开已有项目" @click="createProject(false)">新建 / 打开</el-button>
            </h2>
            <div id="projectListContent" class="projectItems">
              <el-card v-if="projectSectionVisible" class="projectLaunchCard" shadow="never" :bodyStyle="{ padding: '0', height: '100%' }">
                <button class="projectLaunch" type="button" :disabled="creating || opening || relocationPicker?.selecting" :aria-busy="creating || relocationPicker?.selecting" title="选择空文件夹新建，或打开已有项目" @click="createProject(false)">
                  <span class="launchIcon">
                    <icon-loader-2 v-if="creating || relocationPicker?.selecting" class="isLoading" :size="24" aria-hidden="true" />
                    <icon-plus v-else :size="24" aria-hidden="true" />
                  </span>
                  <span class="launchText">
                    <span class="launchTitle">新建项目</span>
                    <span class="launchDescription">或打开已有项目</span>
                  </span>
                </button>
              </el-card>
              <projectCard v-for="project in sortedProjects" :key="project.directory" class="homeProjectCard" :project="project" :dateOnly="!projectSectionVisible" :disabled="creating || opening" :actionsLoading="exportingDirectory === project.directory" @select="openProject(project)">
                <template #actions>
                  <el-dropdown-item :icon="IconEdit" :disabled="creating || opening || exportingDirectory === project.directory" @click="renameProject(project)">重命名</el-dropdown-item>
                  <el-dropdown-item :icon="IconFileZip" :disabled="creating || opening || !!exportingDirectory" @click="exportProject(project)">打包导出 ZIP</el-dropdown-item>
                  <el-dropdown-item class="removeAction" :icon="IconTrash" divided :disabled="creating || opening || exportingDirectory === project.directory" title="从列表移除，不删除文件" @click="workspaceStore.removeProject(project.directory)">移除项目</el-dropdown-item>
                </template>
              </projectCard>
            </div>
          </section>
          <div v-show="!projectSectionVisible" data-home-section="explore"><explore :scrollElement="pageScroll?.wrapRef" /></div>
        </el-main>
      </div>
    </el-scrollbar>
    <assetLibraryDialog v-if="currentUser?.role !== 'user'" v-model="assetsVisible" />
    <settings v-model="settingsVisible" />
    <mobileConnect v-if="!publicWeb" v-model="mobileConnectVisible" />
    <workspacePicker ref="relocationPicker" hideTrigger />
  </div>
</template>

<script setup lang="ts">
import { locale, translate } from "@toonflow/i18n/vue";
import axios from "axios";
import { storeToRefs } from "pinia";
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { onBeforeRouteLeave, useRouter } from "vue-router";
import { ElMessage, ElMessageBox, type InputInstance, type ScrollbarInstance } from "element-plus";
import { getReadableFileMimeType, readableFileAccept } from "@toonflow/server/documentFormats";
import {
  IconQrcode, IconDeviceDesktop, IconHome, IconCompass,
  IconArrowUp, IconArrowLeft, IconChevronRight, IconPlus, IconLoader2,
  IconFolder, IconEdit, IconFileZip, IconTools,
  IconTrash, IconPaperclip, IconInfinity, IconLayoutBoard, IconPhoto,
} from "@tabler/icons-vue";
import modelPopover from "@/components/modelPopover.vue";
import attachmentList from "@/components/agent/attachmentList.vue";
import { createPastedTextFile, readTextAttachment } from "@/components/agent/textAttachments";
import type { AgentAttachment } from "@/components/agent/types";
import logoUrl from "@toonflow/assets/jianbaiLogo.svg";
import { useWorkspaceStore, type Project } from "@/stores/workspace";
import { currentUser, publicWeb } from "@/stores/multiTenant";
import { hasDesktopUpdate } from "@/stores/desktopUpdate";
import { deviceHubEnabled, mobileConnection, mobileConnectionLabel } from "@/lib/mobile";
import useWorkspaceFiles from "@/lib/workspaceFiles";
import saveFile from "@/lib/saveFile";
import { waitForControlValue } from "@/lib/mcpControl";
import settings from "@/components/settings/index.vue";
import assetLibraryDialog from "./assetLibraryDialog.vue";
import explore from "./pages/explore/index.vue";
const trumanMapPage = defineAsyncComponent(() => import("./pages/trumanMap/index.vue"));
import projectCard from "./pages/projects/projectCard.vue";
import workspacePicker from "./workspacePicker.vue";
import photoCraft from "./photoCraft.vue";
import { comicFileName, createComicProject } from "@/pages/infiniteComic/comicProject";

const settingsVisible = ref(false);
const assetsVisible = ref(false);
const mobileConnectVisible = ref(false);
const sidebarCollapsed = ref(false);
const pageScroll = ref<ScrollbarInstance>();
const activeSection = ref("home");
const photoCraftOpened = ref(false);
const photoCraftDirty = ref(false);
const oriPatchVisible = ref(false);
const oriPatchOpened = ref(false);
const homeSections = [
  { id: "home", label: "首页", icon: IconHome },
  { id: "infiniteCanvas", label: "无限画布", icon: IconInfinity },
  { id: "infiniteComic", label: "无限漫画", icon: IconLayoutBoard, beta: true },
  { id: "photoCraft", label: "PS图像编辑", beta: true },
  { id: "projects", label: "项目", icon: IconFolder },
  { id: "tools", label: "工具", icon: IconTools },
  { id: "explore", label: "探索", icon: IconCompass },
  { id: "trumanMap", label: "白模预演 TrumanMap", icon: IconCompass },
];
const mobileConnect = defineAsyncComponent(() => import("@/components/mobileConnect.vue"));
const pluginMarket = defineAsyncComponent(() => import("@/components/settings/panels/pluginMarket/index.vue"));
const router = useRouter();
const pageLifetime = new AbortController();
async function confirmPhotoCraftLeave() {
  if (!photoCraftOpened.value || !photoCraftDirty.value) return true;
  try {
    await ElMessageBox.confirm("离开首页会关闭 PhotoCraft。请确认图片已经保存或导出。", "离开图片编辑器", {
      confirmButtonText: "已保存，离开", cancelButtonText: "继续编辑", type: "warning",
    });
    photoCraftDirty.value = false;
    return true;
  } catch { return false; }
}
onBeforeRouteLeave(() => creating.value || opening.value || confirmPhotoCraftLeave());

function confirmEditorUnload(event: BeforeUnloadEvent) {
  if (!photoCraftOpened.value || !photoCraftDirty.value) return;
  event.preventDefault();
  event.returnValue = "";
}
onMounted(() => window.addEventListener("beforeunload", confirmEditorUnload));
onUnmounted(() => window.removeEventListener("beforeunload", confirmEditorUnload));
const creating = ref(false);
const opening = ref(false);
const exportingDirectory = ref("");
const promptWorkspacePicker = ref<InstanceType<typeof workspacePicker>>();
const relocationPicker = ref<InstanceType<typeof workspacePicker>>();
const prompt = ref("");
const promptInput = ref<InputInstance>();
const promptAttachments = ref<AgentAttachment[]>([]);
const attachmentInput = ref<HTMLInputElement>();
const attachmentAccept = `image/*,video/*,${readableFileAccept}`;
const draggingAttachments = ref(false);
let attachmentDragDepth = 0;
const workspaceStore = useWorkspaceStore();
const { project, projectList } = storeToRefs(workspaceStore);
const workspaceDirectory = ref(project.value?.directory ?? "");
const placeholderPhrases = [
  "描述你想创作的内容，让灵感从这里开始…",
  "把一个故事灵感，变成一段精彩的短片…",
  "为你的主角设计独特的外形和性格…",
  "创作一段雨夜街头的电影感镜头…",
  "把这段文字拆解成连贯的分镜画面…",
  "为一场奇幻冒险生成场景和角色…",
  "为你的画面配上一段合适的音乐…",
  "写一段温暖的旁白，讲述这个故事…",
  "设计一支富有想象力的产品宣传片…",
  "从一句话开始，搭建你的创作工作流…",
];
const promptPlaceholder = ref(translate(placeholderPhrases[0]!));

function openOriPatch() {
  oriPatchOpened.value = true;
  oriPatchVisible.value = true;
}

onMounted(() => {
  watch(() => router.currentRoute.value.query.section, section => {
    if (typeof section === "string" && homeSections.some(item => item.id === section)) void scrollToSection(section);
  }, { immediate: true });
  window.addEventListener("dragend", clearAttachmentDrag, true);
  window.addEventListener("drop", clearAttachmentDrag, true);
  window.addEventListener("blur", clearAttachmentDrag);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let phraseIndex = 0;
  watch([() => !!prompt.value, locale], ([hasInput], _previous, onCleanup) => {
    if (reduceMotion) {
      promptPlaceholder.value = translate(placeholderPhrases[0]!);
      return;
    }
    if (hasInput) return;
    const segmenter = new Intl.Segmenter(locale.value, { granularity: "grapheme" });
    const phrases = placeholderPhrases.map(phrase => [...segmenter.segment(translate(phrase))].map(part => part.segment));
    let characterCount = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;
    promptPlaceholder.value = "";

    function typePlaceholder() {
      const phrase = phrases[phraseIndex]!;
      characterCount += deleting ? -1 : 1;
      promptPlaceholder.value = phrase.slice(0, characterCount).join("");
      let delay = deleting ? 35 : 85;
      if (characterCount === phrase.length) {
        deleting = true;
        delay = 1800;
      } else if (characterCount === 0) {
        deleting = false;
        phraseIndex = (phraseIndex + 1) % placeholderPhrases.length;
        delay = 300;
      }
      timer = setTimeout(typePlaceholder, delay);
    }

    timer = setTimeout(typePlaceholder, 300);
    onCleanup(() => clearTimeout(timer));
  }, { immediate: true });
});

onUnmounted(() => {
  pageLifetime.abort();
  if (router.currentRoute.value.path !== "/workspace") workspaceStore.projectLoading = false;
  window.removeEventListener("dragend", clearAttachmentDrag, true);
  window.removeEventListener("drop", clearAttachmentDrag, true);
  window.removeEventListener("blur", clearAttachmentDrag);
});
watch([creating, opening], ([creating, opening]) => {
  if (creating || opening) {
    clearAttachmentDrag();
    workspaceStore.projectLoadingDrawn = false;
    workspaceStore.projectLoading = true;
  } else if (!["/workspace", "/comic"].includes(router.currentRoute.value.path)) {
    workspaceStore.projectLoading = false;
  }
}, { flush: "sync" });

const selectedModel = ref("");
const reasoningEffort = ref("");
const projectSectionVisible = computed(() => ["infiniteCanvas", "infiniteComic", "projects", "team"].includes(activeSection.value));
const projectFilter = computed(() => ["infiniteCanvas", "infiniteComic", "team"].includes(activeSection.value) ? activeSection.value : "all");
const sortedProjects = computed(() => projectList.value
  .filter(project => projectFilter.value === "all"
    || (project.projectKind ?? "infiniteCanvas") === projectFilter.value)
  .sort((left, right) => right.lastOpenedAt - left.lastOpenedAt));

async function scrollToSection(section: string) {
  activeSection.value = section;
  if (section === "photoCraft") {
    photoCraftOpened.value = true;
    return;
  }
  if (section === "tools" || section === "trumanMap") return;
  await nextTick();
  if (projectSectionVisible.value) {
    pageScroll.value?.scrollTo({ top: 0 });
    return;
  }
  const wrap = pageScroll.value?.wrapRef;
  const target = wrap?.querySelector<HTMLElement>(`[data-home-section="${section}"]`);
  if (!wrap || !target) return;
  activeSection.value = section;
  pageScroll.value?.scrollTo({
    top: section === "home" ? 0 : wrap.scrollTop + target.getBoundingClientRect().top - wrap.getBoundingClientRect().top - 32,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

function updateActiveSection() {
  if (projectSectionVisible.value || ["tools", "photoCraft", "trumanMap"].includes(activeSection.value)) return;
  const wrap = pageScroll.value?.wrapRef;
  if (!wrap) return;
  if (wrap.scrollTop > 0 && wrap.scrollTop + wrap.clientHeight >= wrap.scrollHeight - 2) {
    activeSection.value = "explore";
    return;
  }
  const top = wrap.getBoundingClientRect().top + 120;
  for (const section of wrap.querySelectorAll<HTMLElement>("[data-home-section]")) {
    if (section.getBoundingClientRect().top <= top) activeSection.value = section.dataset.homeSection!;
  }
}

function pasteAttachments(event: ClipboardEvent) {
  if (creating.value || opening.value) return;
  try {
    const files = Array.from(event.clipboardData?.files ?? []);
    if (!files.length) {
      const file = createPastedTextFile(event.clipboardData?.getData("text/plain") ?? "");
      if (file) files.push(file);
    }
    if (!files.length) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    addAttachments(files);
  } catch (error) {
    event.preventDefault();
    event.stopImmediatePropagation();
    ElMessage.error(error instanceof Error ? error.message : "添加附件失败，请重试");
  }
}

function selectAttachments(event: Event) {
  const input = event.target as HTMLInputElement;
  addAttachments(Array.from(input.files ?? []));
  input.value = "";
}

function clearAttachmentDrag() {
  attachmentDragDepth = 0;
  draggingAttachments.value = false;
}

function dragEnterAttachments(event: DragEvent) {
  if (!event.dataTransfer?.types.includes("Files")) return;
  event.preventDefault();
  event.stopPropagation();
  if (creating.value || opening.value) return clearAttachmentDrag();
  attachmentDragDepth++;
  draggingAttachments.value = true;
}

function dragOverAttachments(event: DragEvent) {
  if (!event.dataTransfer?.types.includes("Files")) return;
  event.preventDefault();
  event.stopPropagation();
  event.dataTransfer.dropEffect = creating.value || opening.value ? "none" : "copy";
  if (creating.value || opening.value) return clearAttachmentDrag();
  attachmentDragDepth = Math.max(1, attachmentDragDepth);
  draggingAttachments.value = true;
}

function dragLeaveAttachments(event: DragEvent) {
  if (!draggingAttachments.value) return;
  attachmentDragDepth = Math.max(0, attachmentDragDepth - 1);
  const target = event.currentTarget;
  if (!attachmentDragDepth || (target instanceof Node && event.relatedTarget instanceof Node && !target.contains(event.relatedTarget))) clearAttachmentDrag();
}

function dropAttachments(event: DragEvent) {
  if (!event.dataTransfer?.types.includes("Files")) return;
  event.preventDefault();
  event.stopPropagation();
  clearAttachmentDrag();
  addAttachments(Array.from(event.dataTransfer.files));
}

function addAttachments(files: File[]) {
  if (creating.value || opening.value) return;
  for (const file of files) {
    const readableMimeType = getReadableFileMimeType(file.name, file.type);
    const mimeType = readableMimeType ?? file.type.split(";")[0]!.trim().toLowerCase();
    if (!readableMimeType && !/^(image|video)\//.test(mimeType)) {
      ElMessage.warning("只支持图片、视频和受支持的文本或文档文件");
      continue;
    }
    if (!file.size || file.size > 100 * 1024 * 1024) {
      ElMessage.warning("附件不能为空且不能超过 100 MB");
      continue;
    }
    if (mimeType === "text/plain" && file.size > 400000) {
      ElMessage.warning("文本附件不能超过 400 KB（400000 字节），请缩减内容后重试。");
      continue;
    }
    if (promptAttachments.value.length >= 20) {
      ElMessage.warning("每条消息最多添加 20 个附件");
      break;
    }
    promptAttachments.value.push({ name: file.name, path: "", mimeType, file });
  }
}

async function restoreAttachment(index: number) {
  const attachment = promptAttachments.value[index];
  if (attachment?.mimeType !== "text/plain" || creating.value || opening.value) return;
  try {
    const text = await readTextAttachment(attachment);
    const currentIndex = promptAttachments.value.indexOf(attachment);
    if (currentIndex < 0 || creating.value || opening.value) return;
    prompt.value += `${prompt.value ? "\n" : ""}${text}`;
    promptAttachments.value.splice(currentIndex, 1);
    await nextTick();
    promptInput.value?.focus();
    promptInput.value?.textarea?.setSelectionRange(prompt.value.length, prompt.value.length);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "取回文本失败，请重试");
  }
}

async function enterWorkspace() {
  const comic = workspaceStore.project?.projectKind === "infiniteComic";
  const page = comic ? import("@/pages/infiniteComic/index.vue") : import("@/pages/workspace/index.vue");
  // 页面代码与开场动画并行加载，路由仍在动画绘制完成后切换。
  await Promise.all([
    page,
    waitForControlValue(() => workspaceStore.projectLoadingDrawn || undefined, pageLifetime.signal).catch(error => {
      if (!pageLifetime.signal.aborted) throw error;
    }),
  ]);
  if (pageLifetime.signal.aborted) return;
  if (!document.hidden) await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  if (pageLifetime.signal.aborted) return;
  await router.push(comic ? "/comic" : "/workspace");
}

async function openProject(project: Project) {
  if (creating.value || opening.value) return;
  if (!await confirmPhotoCraftLeave()) return;
  opening.value = true;
  try {
    const directory = project.directory;
    try { await workspaceStore.openProject(directory); }
    catch (err) {
      if (!axios.isAxiosError(err) || err.response?.status !== 404) throw err;
      const reselect = await ElMessageBox.confirm(`项目“${project.name}”的文件夹不存在，是否重新选择文件夹？`, "工作目录不存在", {
        confirmButtonText: "重新选择", cancelButtonText: "取消", type: "warning",
      }).then(() => true, () => false);
      if (!reselect) return;
      const directory = await relocationPicker.value?.chooseDirectory();
      if (!directory) return;
      await workspaceStore.openProject(directory, project.directory);
    }
    await enterWorkspace();
  } catch (err) {
    ElMessage.error(axios.isAxiosError<{ message?: string }>(err)
      ? err.response?.data.message || "无法打开项目，请重试"
      : err instanceof Error ? err.message : "无法打开项目，请重试");
  } finally { opening.value = false; }
}

async function exportProject(project: Project) {
  if (creating.value || opening.value || exportingDirectory.value) return;
  const directory = project.directory;
  exportingDirectory.value = directory;
  try {
    let name = project.name.replace(/[<>:"/\\|?*\x00-\x1f\x7f-\x9f]/g, "_").slice(0, 120).replace(/[. ]+$/, "");
    if (!name || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name = "Toonflow";
    const files = useWorkspaceFiles(directory);
    await saveFile(() => files.exportZip(pageLifetime.signal), `${name}.zip`);
  } catch (error) {
    if (pageLifetime.signal.aborted) return;
    let message = error instanceof Error ? error.message : translate("导出项目失败，请重试");
    if (axios.isAxiosError(error)) {
      const data = error.response?.data instanceof Blob
        ? await error.response.data.text().then(JSON.parse).catch(() => null) : error.response?.data;
      if (typeof data?.message === "string") message = data.message;
    }
    ElMessage.error(message);
  } finally { exportingDirectory.value = ""; }
}

async function renameProject(project: Project) {
  const result = await ElMessageBox.prompt("请输入项目名称", "重命名项目", {
    inputValue: project.name, confirmButtonText: "保存", cancelButtonText: "取消",
    inputValidator: value => !!value?.trim() || "项目名称不能为空",
  }).catch(() => null);
  if (result) workspaceStore.renameProject(project.directory, result.value);
}

async function createProject(fromPrompt = true) {
  if (creating.value || opening.value || (fromPrompt && !workspaceDirectory.value)) return;
  const projectKind = !fromPrompt && projectFilter.value === "infiniteComic" ? "infiniteComic" : "infiniteCanvas";
  if (!await confirmPhotoCraftLeave()) return;
  const path = fromPrompt ? workspaceDirectory.value : await relocationPicker.value?.chooseDirectory();
  if (!path || creating.value || opening.value || pageLifetime.signal.aborted) return;
  creating.value = true;
  try {
    const { directory, empty } = await useWorkspaceFiles(path).list();
    if (fromPrompt && !empty) return ElMessage.warning("该文件夹不为空，请重新选择空文件夹；已有项目请使用“新建项目”入口或点击项目列表打开。");
    if (empty) {
      if (projectKind === "infiniteComic") await useWorkspaceFiles(directory).writeJson(comicFileName, createComicProject(directory.split(/[\\/]/).filter(Boolean).at(-1) || "漫画项目"), true);
      else await useWorkspaceFiles(directory).writeJson("画布1.json", { toonflowCanvas: true, nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } }, true);
    }
    await workspaceStore.openProject(directory);
    if (fromPrompt && (prompt.value.trim() || promptAttachments.value.length)) {
      workspaceStore.pendingAgentMessage = { directory: workspaceStore.project!.directory, prompt: prompt.value, attachments: [...promptAttachments.value], model: selectedModel.value, reasoningEffort: reasoningEffort.value };
    }
    await enterWorkspace();
  } catch (err) {
    ElMessage.error(axios.isAxiosError<{ message?: string }>(err)
      ? err.response?.data.message || "无法打开或创建项目，请重试"
      : err instanceof Error ? err.message : "无法打开或创建项目，请重试");
  } finally {
    creating.value = false;
  }
}
</script>

<style lang="scss" scoped>
.home {
  --sidebarWidth: 208px;
  --sidebarMotion: 220ms;
  --sidebarFade: 140ms;
  position: relative;
  display: grid;
  grid-template-columns: var(--sidebarWidth) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  height: 100dvh;
  overflow: hidden;
  color: var(--el-text-color-primary);
  background: color-mix(in srgb, var(--el-bg-color) 96%, var(--el-text-color-primary));
  transition: grid-template-columns var(--sidebarMotion) ease;

  @media (prefers-reduced-motion: reduce) { transition: none; }

  &.sidebarCollapsed {
    --sidebarWidth: 72px;

    .homeSidebar {
      .sidebarHeader {
        .sidebarBrand {
          gap: 0;

          .brandName { max-width: 0; opacity: 0; }
        }

        .sidebarToggle { inset-inline-start: 9px; opacity: 0; }

        @media (min-width: 901px) {
          &:hover, &:has(.sidebarToggle:focus-visible) {
            .sidebarLogo { opacity: 0; }
            .sidebarToggle { opacity: 1; }
          }
        }

        // 触屏没有悬停，收起后直接显示展开按钮。
        @media (min-width: 901px) and (any-pointer: coarse) {
          .sidebarLogo { opacity: 0; }
          .sidebarToggle { opacity: 1; }
        }
      }

      .sidebarItem {
        gap: 0;
        padding-inline: 14px;

        .sidebarText { max-width: 0; opacity: 0; }
      }
    }
  }

  .homeSidebar {
    position: relative;
    grid-column: 1;
    grid-row: 1;
    min-height: 0;
    display: flex;
    flex: 0 0 var(--sidebarWidth);
    flex-direction: column;
    width: var(--sidebarWidth);
    padding: 20px 12px 16px;
    overflow: hidden;
    border-inline-end: 1px solid var(--el-border-color-lighter);
    background: inherit;
    transition: flex-basis var(--sidebarMotion) ease, width var(--sidebarMotion) ease;

    .sidebarHeader {
      position: relative;
      display: flex;
      align-items: center;
      flex-shrink: 0;
      height: 30px;
      gap: 8px;
      margin-bottom: 24px;
      padding: 0 8px;

      .sidebarBrand {
        display: flex;
        align-items: center;
        min-width: 0;
        gap: 9px;
        overflow: hidden;
        transition: gap var(--sidebarMotion) ease;

        .sidebarLogo {
          flex-shrink: 0;
          width: 30px;
          height: 30px;
          transition: opacity var(--sidebarFade) ease;

          .dark & { filter: invert(1); }
        }

        .brandName {
          max-width: 150px;
          overflow: hidden;
          font-size: 20px;
          font-weight: 600;
          letter-spacing: -0.5px;
          white-space: nowrap;
          transition: max-width var(--sidebarMotion) ease, opacity var(--sidebarFade) ease;
        }
      }

      .sidebarToggle {
        position: absolute;
        top: 1px;
        inset-inline-start: calc(100% - 32px);
        display: grid;
        flex-shrink: 0;
        place-items: center;
        width: 28px;
        height: 28px;
        padding: 0;
        border: 0;
        border-radius: var(--ui-radius);
        background: transparent;
        color: var(--el-text-color-secondary);
        cursor: pointer;
        transition: inset-inline-start var(--sidebarMotion) ease, opacity var(--sidebarFade) ease;

        &:hover { background: var(--el-fill-color); color: var(--el-text-color-primary); }
        &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
        &:dir(rtl) svg { transform: scaleX(-1); }
      }
    }

    .sidebarItem {
      display: flex;
      align-items: center;
      flex-shrink: 0;
      min-height: 36px;
      width: 100%;
      gap: 10px;
      padding: 7px 12px;
      border: 0;
      border-radius: var(--ui-radius);
      background: transparent;
      color: var(--el-text-color-regular);
      font: inherit;
      font-size: 14px;
      line-height: 1.5;
      text-align: start;
      text-decoration: none;
      cursor: pointer;
      transition: gap var(--sidebarMotion) ease, padding var(--sidebarMotion) ease;

      > svg { flex-shrink: 0; }
      .psIcon {
        display: grid;
        flex-shrink: 0;
        place-items: center;
        width: 18px;
        height: 18px;
        border: 1px solid rgb(49 168 255 / 35%);
        border-radius: 4px;
        background: #001e36;
        color: #31a8ff;
        font-family: Arial, sans-serif;
        font-size: 11px;
        font-weight: 700;
        line-height: 1;
      }
      .sidebarText {
        min-width: 0;
        max-width: 180px;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        .betaBadge {
          margin-inline-start: 6px;
          padding: 1px 5px;
          border: 1px solid var(--el-border-color);
          border-radius: var(--ui-radius-small);
          color: var(--el-text-color-secondary);
          font-size: 10px;
        }
        transition: max-width var(--sidebarMotion) ease, opacity var(--sidebarFade) ease;
      }

      .sidebarIcon {
        position: relative;
        display: inline-flex;
        flex-shrink: 0;

        .connectionDot, .updateDot {
          position: absolute;
          top: -2px;
          inset-inline-end: -3px;
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--el-color-success);
          box-shadow: 0 0 0 2px var(--el-bg-color);
        }

        .updateDot { background: var(--el-color-danger); }
      }

      &:hover:not(:disabled) { background: var(--el-fill-color); color: var(--el-text-color-primary); }
      &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
      &:disabled { cursor: wait; opacity: 0.6; }
      &.active { background: var(--el-fill-color-light); color: var(--el-text-color-primary); font-weight: 500; }
      &.connected { color: var(--el-color-success); }
    }

    .sidebarNav, .sidebarFooter { display: flex; flex-direction: column; gap: 4px; }
    .sidebarNav {
      flex: 1 1 auto;
      min-height: 0;
      overflow-x: hidden;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;

      .sidebarDivider { margin: 12px 8px; border: 0; border-top: 1px solid var(--el-border-color-lighter); }
    }
    .sidebarFooter { margin-top: auto; padding-top: 24px; }

    @media (prefers-reduced-motion: reduce) {
      --sidebarMotion: 0ms;
      --sidebarFade: 0ms;
    }
  }

  .pageScroll {
    grid-column: 2;
    grid-row: 1;
    position: relative;
    flex: 1;
    min-width: 0;
    height: 100%;

    :deep(.el-scrollbar__view) { min-height: 100%; }

    &.toolPage {
      overflow: hidden;

      .toolCatalog {
        height: 100%;
        box-sizing: border-box;
        padding: 32px clamp(20px, 4vw, 56px);

        h1 { margin: 0 0 24px; font-size: 22px; font-weight: 600; }

        .toolCard {
          display: flex;
          align-items: center;
          width: min(100%, 420px);
          min-height: 88px;
          gap: 14px;
          padding: 16px;
          border: 1px solid var(--el-border-color-lighter);
          border-radius: 8px;
          background: var(--el-bg-color-overlay);
          color: var(--el-text-color-primary);
          text-align: left;
          cursor: pointer;

          &:hover { border-color: var(--el-border-color); background: var(--el-fill-color-light); }
          &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }

          .toolIcon { display: grid; flex: 0 0 40px; height: 40px; place-items: center; border-radius: 8px; background: var(--el-fill-color); color: var(--el-text-color-regular); }
          .toolInfo { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 5px; }
          .toolInfo strong { font-size: 14px; font-weight: 550; }
          .toolInfo span { color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.5; }
          .toolArrow { flex: 0 0 auto; color: var(--el-text-color-secondary); }
        }
      }

      .toolWorkspace {
        display: grid;
        grid-template-rows: 48px minmax(0, 1fr);
        height: 100%;

        .toolHeader { display: flex; align-items: center; gap: 8px; padding: 0 16px; border-bottom: 1px solid var(--el-border-color-lighter); }
        .toolHeader strong { font-size: 14px; font-weight: 550; }
        .toolFrame { width: 100%; height: 100%; border: 0; background: #111215; }
      }
    }

    .pageBody {
      position: relative;
      min-height: 100%;

      .pageContent {
        padding: 24px clamp(20px, 4vw, 56px) 56px;

        .creationPanel {
          max-width: 800px;
          margin: clamp(20px, 4vh, 44px) auto 40px;

          .brand {
            display: flex;
            align-items: center;
            gap: clamp(8px, 1vw, 12px);
            margin-bottom: 18px;

            .brandLogo {
              flex-shrink: 0;
              width: clamp(26px, 3vw, 34px);
              height: clamp(26px, 3vw, 34px);

              .dark & {
                filter: invert(1);
              }
            }

            h1 {
              margin: 0;
              font-size: clamp(22px, 2.4vw, 29px);
              font-weight: 500;
              line-height: 1.3;
              letter-spacing: -0.5px;
            }
          }

          .promptArea {
            position: relative;

            .promptCard {
              position: relative;
              border-radius: 16px;
              border-color: var(--el-border-color-light);
              background: color-mix(in srgb, var(--el-bg-color-overlay) 70%, transparent);
              box-shadow: none;
              transition: border-color 0.2s, box-shadow 0.2s;

              &:focus-within, &.draggingAttachments {
                border-color: var(--el-color-primary-light-5);
                box-shadow: 0 0 0 2px color-mix(in srgb, var(--el-color-primary) 8%, transparent);
              }

              :deep(.el-card__body) {
                padding: 14px 18px 4px;
              }

              .attachmentDropOverlay {
                position: absolute;
                inset: 0;
                z-index: 2;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 4px;
                border-radius: inherit;
                background: var(--el-bg-color);
                color: var(--el-text-color-primary);
                pointer-events: none;

                > svg { color: var(--el-text-color-secondary); }
                strong { font-size: 14px; font-weight: 500; }
                span { color: var(--el-text-color-secondary); font-size: 12px; }
              }

              .promptAttachments {
                margin-bottom: 12px;
              }

              :deep(.el-textarea__inner) {
                padding: 4px 0;
                box-shadow: none;
                background: transparent;
                font-size: 15px;
                line-height: 1.9;
              }

              :deep(.el-card__footer) {
                padding: 8px 14px 14px;
                border-top: 0;
                background: transparent;
              }

              .composerFooter {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 10px;

                .composerTools {
                  display: flex;
                  align-items: center;
                  flex: 1 1 160px;
                  min-width: 0;
                  gap: 6px;

                  .attachmentButton {
                    flex-shrink: 0;
                    width: 36px;
                    height: 36px;
                    margin: 0;
                    background: var(--el-fill-color-light);
                    color: var(--el-text-color-regular);

                    &:hover:not(:disabled) {
                      background: var(--el-color-primary-light-9);
                      color: var(--el-color-primary);
                    }
                  }

                  :deep(.workspaceButton) {
                    max-width: calc(100% - 42px);
                    height: 36px;
                    margin: 0;
                    padding: 0 10px;
                    border-radius: calc(var(--ui-radius) * 2);
                    color: var(--el-text-color-secondary);
                  }
                }

                .sendActions {
                  display: flex;
                  align-items: center;
                  justify-content: flex-end;
                  min-width: 0;
                  max-width: 100%;
                  margin-inline-start: auto;
                  gap: 8px;

                  .modelSelect {
                    min-width: 0;
                    max-width: 280px;

                    :deep(.modelButton) {
                      height: 36px;
                      border-radius: calc(var(--ui-radius) * 2);
                    }
                  }

                  .sendButton {
                    flex-shrink: 0;
                    height: 38px;
                    margin: 0;
                    border-radius: calc(var(--ui-radius) * 2);

                    &.is-circle { width: 38px; border-radius: 50%; }
                  }
                }

                @media (max-width: 560px) {
                  .composerTools { flex-basis: 100%; }

                  .sendActions {
                    width: 100%;
                    justify-content: space-between;

                    .modelSelect { flex: 1; }
                  }
                }
              }

              @media (prefers-reduced-motion: reduce) {
                transition: none;
              }
            }

            .workspaceHint {
              margin: 12px 16px 0;
              color: var(--el-text-color-secondary);
              font-size: 12px;
              line-height: 1.7;
            }
          }
        }

        .projectList {
          max-width: 1280px;
          margin: 0 auto;

          &.compactProjects {
            margin-bottom: 32px;

            .projectTabs {
              align-items: center;
              gap: 4px clamp(12px, 2vw, 28px);

              .compactLaunch {
                margin-inline-start: auto;
                padding-inline: 10px;
                font-size: 14px;
                font-weight: 500;
              }
            }

            .projectItems {
              grid-template-columns: repeat(auto-fill, minmax(min(100%, 180px), 1fr));
              gap: 14px;

              .homeProjectCard {
                aspect-ratio: 1;
                min-width: 0;
                min-height: 0;
                border-radius: 12px;
                box-shadow: none;

                :deep(.projectEntry) { min-height: 0; }
                :deep(.projectCover) { flex: 1 1 0; min-height: 0; aspect-ratio: auto; }
                :deep(.projectInfo) { flex: none; padding: 8px 12px; }
              }
            }
          }

          .projectTabs {
            display: flex;
            flex-wrap: wrap;
            gap: 28px;
            margin: 0 0 20px;
            border-bottom: 1px solid var(--el-border-color-lighter);
            font-size: 15px;
            font-weight: 600;
            line-height: 1.5;

            button {
              position: relative;
              min-height: 44px;
              padding: 0;
              border: 0;
              border-radius: var(--ui-radius);
              background: transparent;
              color: var(--el-text-color-secondary);
              font: inherit;
              text-align: start;
              cursor: pointer;

              &.active {
                color: var(--el-text-color-primary);

                &::after {
                  position: absolute;
                  inset-inline: 0;
                  bottom: -1px;
                  height: 2px;
                  border-radius: 2px;
                  background: var(--el-color-primary);
                  content: "";
                }
              }
              &:hover { color: var(--el-text-color-primary); }
              &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 4px; }
            }
          }

          .projectItems {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
            grid-auto-rows: 1fr;
            gap: 20px;

            .homeProjectCard, .projectLaunchCard {
              box-shadow: 0 2px 8px rgb(0 0 0 / 8%);
              transition: border-color 160ms ease, box-shadow 160ms ease;

              &:hover, &:focus-within {
                border-color: var(--el-border-color);
                box-shadow: 0 4px 14px rgb(0 0 0 / 13%);
              }

              @media (prefers-reduced-motion: reduce) { transition: none; }
            }

            .homeProjectCard {
              :deep(.projectInfo) {
                gap: 4px;
                padding-block: 13px;

                .projectTime {
                  overflow: hidden;
                  text-overflow: ellipsis;
                  white-space: nowrap;
                  font-variant-numeric: tabular-nums;
                }
              }

              :deep(.projectMenuButton) {
                border-radius: 50%;
                background: rgb(0 0 0 / 64%);
                color: var(--el-color-white);

                &:hover:not(:disabled), &[aria-expanded="true"] {
                  background: rgb(0 0 0 / 82%);
                  color: var(--el-color-white);
                }
              }
            }

            .projectLaunchCard {
              position: relative;
              border-radius: calc(var(--ui-radius) * 2.5);
              border-color: var(--el-border-color-lighter);
              background: color-mix(in srgb, var(--el-bg-color-overlay) 70%, transparent);

              &:focus-within {
                border-color: var(--el-color-primary-light-5);
              }

              .projectLaunch {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 12px;
                width: 100%;
                height: 100%;
                min-height: 240px;
                padding: 20px;
                border: 0;
                border-radius: calc(var(--ui-radius) * 2.5);
                background: transparent;
                color: inherit;
                font: inherit;
                text-align: center;
                cursor: pointer;

                &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: -2px; }
                &:disabled { cursor: wait; opacity: 0.6; }
                .launchIcon {
                  display: grid;
                  place-items: center;
                  width: 36px;
                  height: 36px;
                  border-radius: 50%;
                  background: var(--el-color-primary-light-9);
                  color: var(--el-color-primary);

                  .isLoading { animation: launchSpin 1.5s linear infinite; }

                  @media (prefers-reduced-motion: reduce) {
                    .isLoading { animation: none; }
                  }
                }

                .launchText {
                  display: flex;
                  flex-direction: column;
                  gap: 6px;

                  .launchTitle { font-size: 15px; font-weight: 500; line-height: 1.8; }
                  .launchDescription { color: var(--el-text-color-secondary); font-size: 13px; line-height: 1.6; }
                }
              }
            }
          }
        }
      }
    }
  }

  @media (max-width: 900px) {
    --sidebarWidth: 72px;

    .homeSidebar {
      .sidebarHeader {
        .sidebarBrand {
          gap: 0;

          .brandName { max-width: 0; opacity: 0; }
        }

        .sidebarToggle { display: none; }
      }

      .sidebarItem {
        gap: 0;
        padding-inline: 14px;

        .sidebarText { max-width: 0; opacity: 0; }
      }
    }
  }

  @media (max-width: 560px) {
    .pageScroll .pageBody .pageContent { padding: 24px 16px 40px; }
    .homeSidebar .sidebarItem { min-height: 44px; }
  }
}
@keyframes launchSpin {
  to { transform: rotate(360deg); }
}
</style>
