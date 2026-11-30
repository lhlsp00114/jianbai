import { Router } from "express";
import { z } from "zod";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";
import u from "@/utils";

export default Router().get("/", validateFields({
  directory: z.string().min(1).max(4096), taskId: z.uuid(), path: z.string().min(1).max(4096), details: z.literal("1").optional(),
}, "query"), async (req, res) => {
  const { directory, taskId, path } = req.query as { directory: string; taskId: string; path: string };
  const cwd = await u.workspace.resolveWorkspace(req, directory);
  const details = await u.mediaTasks.generationForOutput(cwd, taskId, path, u.multiTenant.requestIdentity(req));
  res.set("Cache-Control", "no-store").json(success({ prompt: details?.prompt ?? "", ...(req.query.details === "1" && details ? { generation: details } : {}) }));
});
