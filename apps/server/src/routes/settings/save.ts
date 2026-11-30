import { mergeKeyGroups, publicKeyGroups } from "@/utils/media/keyGroups";
import u from "@/utils";
import { Router } from "express";
import { z } from "zod";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";
import { maxSystemPromptLength } from "@/agent/runtime/prompt";
import { t } from "@/lib/i18n";
import { accountProviderSchema, providerSchema } from "@/utils/ai";
import { nodeToolPermissionsSchema } from "@toonflow/tool-canvas/runtime";

const router = Router();
let saveQueue = Promise.resolve();

export default router.put("/", validateFields({ expectedKeyRevision: z.number().int().nonnegative().optional(), expectedRevision: z.number().int().min(0).max(2147483646).optional(), settings: z.record(z.string(), z.json()).and(z.object({
  agentSystemPrompt: z.string().max(maxSystemPromptLength, { error: () => t`系统提示词不能超过 ${maxSystemPromptLength} 个字符` }).optional(),
  agentNodeTools: nodeToolPermissionsSchema.optional(),
  mediaKeyGroups: z.array(z.object({
    id: z.string().regex(/^mediaKey[a-f0-9]{32}$/),
    name: z.string().trim().min(1).max(120),
    providerId: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$/).refine(id => !["tokengo", "toonflow"].includes(id.toLowerCase())),
    previousProviderId: z.string().min(1).max(200).optional(),
    apiKey: z.string().trim().max(16384).optional(),
    note: z.string().max(2000),
    enabled: z.boolean(),
    scope: z.enum(["all", "text", "image", "video", "media"]).optional(),
    models: z.array(z.string().min(1).max(200)).max(2000),
  })).max(500).refine(groups => new Set(groups.map(group => group.id)).size === groups.length).optional(),
  customProviders: z.array(providerSchema.extend({
    id: z.string().min(1).refine(value => value.toLowerCase() !== "toonflow", "toonflow 为账号供应商保留 ID"), label: z.string(),
  })).optional(),
  toonflowProvider: accountProviderSchema.nullable().optional(),
  network: u.network.networkSchema.optional(),
  multiTenantEnabled: z.boolean().optional(),
  desktopAutoUpdate: z.boolean().optional(),
  desktopUpdateSource: z.enum(["official", "github", "custom"]).optional(),
  desktopUpdateCustomUrl: z.string().max(2048).refine(value => !value || u.desktop.isValidUpdateUrl(value),
    "自定义更新源必须是不含账号、查询参数或锚点的 HTTP(S) 地址").optional(),
  mcp: z.object({ enabled: z.boolean().optional(), token: z.string().optional(), port: z.number().int().min(1).max(65535).optional() }).optional(),
})).refine(value => value.desktopUpdateSource !== "custom" || !!value.desktopUpdateCustomUrl, {
  path: ["desktopUpdateCustomUrl"], message: "选择自定义更新源前，请先填写有效地址",
}) }), async (req, res) => {
  u.mcpControl.assertAppRequest(req);
  const { settings } = req.body;
  const user = u.multiTenant.requestIdentity(req);
  if (user?.role === "user") {
    const saved = await u.multiTenant.writeUserSettings(user.id, u.multiTenant.userSettings(settings), req.body.expectedRevision);
    res.set("X-Toonflow-Settings-Revision", String(saved.revision));
    return res.json(success({ multiTenantEnabled: true, aiModels: await u.ai.listAiModels() }, "设置已保存"));
  }
  // ACT: 系统代理读取是异步的；串行保存完整快照，避免较早的请求覆盖较晚的配置。
  const saving = saveQueue.then(async () => {
    if (res.locals.multiTenantWeb === true && user?.role === "admin") {
      const previousSettings = u.conf.get("settings", {});
      const creationSettings = { ...previousSettings };
      for (const field of Object.keys(u.multiTenant.userSettings(previousSettings, true))) delete creationSettings[field];
      Object.assign(creationSettings, u.multiTenant.userSettings(settings, true));
      u.cleanNodeMenuSettings(creationSettings);
      u.conf.set("settings", creationSettings);
      return { aiModels: await u.ai.listAiModels(), nodeMenu: u.conf.get("settings.general.nodeMenu") ?? null, multiTenantEnabled: u.multiTenant.isEnabled() };
    }
    u.removeLegacySettings(settings);
    u.cleanNodeMenuSettings(settings);
    const previousSettings = u.conf.get("settings", {});
    const previousAccount = previousSettings.toonflowAccount as { token?: unknown } | null | undefined;
    const nextAccount = settings.toonflowAccount as { token?: unknown } | null | undefined;
    if (!nextAccount?.token || nextAccount.token !== previousAccount?.token) settings.toonflowProvider = null;
    const network = settings.network !== undefined || previousSettings.network !== undefined
      ? await u.network.prepareNetwork(settings.network) : undefined;
    const commit = () => {
      // 开关只由超管接口修改；异步准备完成后读取最新值，避免其他页面的旧快照覆盖。
      settings.multiTenantEnabled = u.multiTenant.isEnabled();
      const revision = u.conf.get("settings.mediaKeyRevision", 0) as number;
      const editingKeys = settings.mediaKeyGroups !== undefined;
      if (editingKeys && req.body.expectedKeyRevision !== undefined && req.body.expectedKeyRevision !== revision) {
        throw Object.assign(new Error("密钥列表已在其他页面更新，请刷新后重新编辑"), { status: 409 });
      }
      const merged = mergeKeyGroups(u.conf.get("settings.mediaKeyGroups"), settings.mediaKeyGroups, u.conf.path);
      if (merged !== undefined) settings.mediaKeyGroups = merged;
      settings.mediaKeyRevision = editingKeys ? revision + 1 : revision;
      u.conf.set("settings", settings);
    };
    if (network) u.network.configureNetwork(network, undefined, commit);
    else commit();
    await u.mcpRuntime.reloadMcpRuntime();
    return { mediaKeyRevision: settings.mediaKeyRevision, mediaKeyGroups: publicKeyGroups(settings.mediaKeyGroups), customProviders: settings.customProviders ?? [], mediaProviderConfigs: settings.mediaProviderConfigs ?? {}, toonflowProvider: settings.toonflowProvider ?? null,
      aiModels: await u.ai.listAiModels(), nodeMenu: u.conf.get("settings.general.nodeMenu") ?? null, multiTenantEnabled: u.multiTenant.isEnabled() };
  });
  saveQueue = saving.then(() => {}, () => {});
  res.json(success(await saving, "设置已保存"));
});
