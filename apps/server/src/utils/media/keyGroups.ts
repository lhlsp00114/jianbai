import conf from "@/utils/conf";
import { dirname, join } from "node:path";
import { readdirSync, readFileSync, statSync } from "@toonflow/file";

type KeyGroup = { id: string; providerId: string; apiKey?: string; name: string; note: string; enabled: boolean; models: string[]; scope?: "all" | "text" | "image" | "video" | "media" };

export function mediaKeyGroups(): KeyGroup[] {
  const groups = conf.get("settings", {}).mediaKeyGroups;
  return Array.isArray(groups) ? groups.filter((group): group is KeyGroup =>
    group && /^mediaKey[a-f0-9]{32}$/.test(group.id) && typeof group.name === "string"
    && typeof group.apiKey === "string" && typeof group.providerId === "string"
    && !["tokenGo", "toonflow"].includes(group.providerId) && Array.isArray(group.models)) : [];
}

export function includesGroupModel(group: KeyGroup, modelId: string, type: string) {
  const scope = group.scope ?? "media";
  if (scope === "media" ? type === "text" : scope !== "all" && scope !== type) return false;
  return group.models.length === 0 || group.models.includes(modelId);
}

export function preferredProviderId(providerId: string, modelId: string, type: string) {
  return mediaKeyGroups().find(group => group.providerId === providerId && group.enabled && group.apiKey
    && includesGroupModel(group, modelId, type))?.id ?? providerId;
}

function groups(value: unknown): KeyGroup[] {
  return Array.isArray(value) ? value : [];
}

export function publicKeyGroups(value: unknown) {
  return groups(value).map(({ id, providerId, name, note, enabled, models, scope, apiKey }) =>
    ({ id, providerId, name, note, enabled, models, scope, configured: Boolean(apiKey) }));
}

function conflict(message: string): never {
  throw Object.assign(new Error(message), { status: 409 });
}

export function mergeKeyGroups(previous: unknown, incoming: unknown, configPath: string) {
  if (incoming === undefined) return previous;
  const previousGroups = groups(previous);
  const stored = new Map(previousGroups.map(group => [group.id, group]));
  const next = groups(incoming).map((entry: KeyGroup & { previousProviderId?: string }) => {
    const { id, providerId, name, note, enabled, models, scope, apiKey, previousProviderId } = entry;
    const existing = stored.get(id);
    if ((previousProviderId !== undefined && previousProviderId !== existing?.providerId)
      || (existing && existing.providerId !== providerId && previousProviderId === undefined)) conflict("供应商绑定已变更，请刷新后重新编辑");
    const key = apiKey?.trim() || existing?.apiKey;
    if (!key) conflict("请为新分组填写密钥");
    return { id, providerId, name, note, enabled, models, scope, apiKey: key };
  });
  const bindings = new Map(next.map(group => [group.id, group]));
  const changed = new Set(previousGroups.filter(group => {
    const binding = bindings.get(group.id);
    return binding?.providerId !== group.providerId || binding.apiKey !== group.apiKey;
  }).map(group => group.id));
  if (!changed.size) return next;

  // 换绑、换钥或删除前检查持久任务，恢复时仍需使用提交任务的供应商和密钥。
  const root = join(dirname(configPath), "mediaTasks");
  let directories;
  try { directories = readdirSync(root, { withFileTypes: true }); }
  catch (cause) { if ((cause as NodeJS.ErrnoException).code === "ENOENT") return next; throw cause; }
  for (const directory of directories) {
    if (!directory.isDirectory() || !/^workspace[a-f0-9]{64}$/.test(directory.name)) continue;
    const folder = join(root, directory.name);
    for (const file of readdirSync(folder, { withFileTypes: true })) {
      if (!file.isFile() || !/^task[a-f0-9]{32}\.json$/.test(file.name)) continue;
      const path = join(folder, file.name);
      if (statSync(path).size > 16 * 1024 * 1024) conflict("任务记录过大，无法确认密钥使用状态");
      const task = JSON.parse(readFileSync(path, "utf8"));
      if (!changed.has(task.keyGroupId ?? task.request?.providerId)) continue;
      if (task.state === "running" || (["cancelled", "interrupted"].includes(task.state) && task.checkpoint?.providerData)) {
        conflict("此密钥仍有关联的未完成任务。可先隐藏旧分组，并新建分组使用新密钥");
      }
    }
  }
  return next;
}
