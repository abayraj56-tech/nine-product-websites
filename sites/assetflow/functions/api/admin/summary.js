import { requireContext } from "../_lib/context.js";
import { errorResponse, json } from "../_lib/http.js";

export async function onRequestGet({ request, env }) {
  const auth = await requireContext(request, env, ["owner", "admin", "manager"]);
  if (auth.response) return auth.response;
  const ctx = auth.context;
  try {
    const [assets, dueInspections, openOrders, members] = await Promise.all([
      env.ASSETFLOW_DB.prepare("SELECT COUNT(*) AS count FROM assets WHERE tenant_id = ?1 AND archived_at IS NULL").bind(ctx.tenantId).first(),
      env.ASSETFLOW_DB.prepare("SELECT COUNT(*) AS count FROM inspections WHERE tenant_id = ?1 AND status = 'in_progress'").bind(ctx.tenantId).first(),
      env.ASSETFLOW_DB.prepare("SELECT COUNT(*) AS count FROM work_orders WHERE tenant_id = ?1 AND status IN ('open','assigned','in_progress','on_hold')").bind(ctx.tenantId).first(),
      env.ASSETFLOW_DB.prepare("SELECT COUNT(*) AS count FROM memberships WHERE tenant_id = ?1 AND status = 'active'").bind(ctx.tenantId).first(),
    ]);
    return json({
      data: {
        organisation: ctx.organisationName,
        role: ctx.role,
        assets: assets?.count ?? 0,
        inspectionsInProgress: dueInspections?.count ?? 0,
        openWorkOrders: openOrders?.count ?? 0,
        activeMembers: members?.count ?? 0,
      },
      requestId: ctx.requestId,
    });
  } catch {
    return errorResponse("SUMMARY_FAILED", "The administrator summary could not be loaded.", 500, ctx.requestId);
  }
}
