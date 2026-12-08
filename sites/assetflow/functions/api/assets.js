import { requireContext } from "./_lib/context.js";
import { errorResponse, json, readJson, requestId, safeText } from "./_lib/http.js";

const CREATE_ROLES = ["owner", "admin", "manager"];

export async function onRequestGet({ request, env }) {
  const auth = await requireContext(request, env);
  if (auth.response) return auth.response;
  const { tenantId, requestId: rid } = auth.context;
  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number.parseInt(url.searchParams.get("limit") || "25", 10) || 25, 1), 100);
  const offset = Math.max(Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0, 0);
  const status = url.searchParams.get("status");
  const search = (url.searchParams.get("q") || "").trim().slice(0, 100);

  try {
    let query = `SELECT id, asset_code, name, manufacturer, model, status, condition_status, location_id, category_id, created_at, updated_at
                 FROM assets WHERE tenant_id = ?1 AND archived_at IS NULL`;
    const values = [tenantId];
    if (status && ["active", "in_repair", "retired", "disposed", "missing"].includes(status)) {
      values.push(status);
      query += ` AND status = ?${values.length}`;
    }
    if (search) {
      values.push(`%${search.replace(/[\\%_]/g, "\\$&")}%`);
      query += ` AND (asset_code LIKE ?${values.length} ESCAPE '\\' OR name LIKE ?${values.length} ESCAPE '\\')`;
    }
    values.push(limit, offset);
    query += ` ORDER BY created_at DESC LIMIT ?${values.length - 1} OFFSET ?${values.length}`;
    const result = await env.ASSETFLOW_DB.prepare(query).bind(...values).all();
    return json({ data: result.results || [], page: { limit, offset } }, 200, { "X-Request-Id": rid });
  } catch {
    return errorResponse("ASSET_QUERY_FAILED", "Assets could not be loaded.", 500, rid);
  }
}

export async function onRequestPost({ request, env }) {
  const auth = await requireContext(request, env, CREATE_ROLES);
  if (auth.response) return auth.response;
  const ctx = auth.context;
  const body = await readJson(request);
  if (!body.ok) return errorResponse("INVALID_REQUEST", body.message, body.status, ctx.requestId);

  const assetCode = safeText(body.value.assetCode, 64);
  const name = safeText(body.value.name, 160);
  if (!assetCode || !name) {
    return errorResponse("VALIDATION_ERROR", "assetCode and name are required (maximum 64 and 160 characters).", 422, ctx.requestId);
  }

  const manufacturer = safeText(body.value.manufacturer, 120);
  const model = safeText(body.value.model, 120);
  const description = typeof body.value.description === "string" ? body.value.description.trim().slice(0, 2000) : null;
  const locationId = safeText(body.value.locationId, 64);
  const categoryId = safeText(body.value.categoryId, 64);
  const serviceInterval = body.value.serviceIntervalDays == null ? null : Number(body.value.serviceIntervalDays);
  if (serviceInterval !== null && (!Number.isInteger(serviceInterval) || serviceInterval < 1 || serviceInterval > 3650)) {
    return errorResponse("VALIDATION_ERROR", "serviceIntervalDays must be a whole number from 1 to 3650.", 422, ctx.requestId);
  }

  const id = crypto.randomUUID();
  const tokenBytes = crypto.getRandomValues(new Uint8Array(24));
  const qrToken = Array.from(tokenBytes, b => b.toString(16).padStart(2, "0")).join("");

  try {
    if (locationId) {
      const location = await env.ASSETFLOW_DB.prepare(
        "SELECT id FROM locations WHERE id = ?1 AND tenant_id = ?2 AND is_active = 1"
      ).bind(locationId, ctx.tenantId).first();
      if (!location) return errorResponse("INVALID_LOCATION", "The selected location is not available in this organisation.", 422, ctx.requestId);
    }
    if (categoryId) {
      const category = await env.ASSETFLOW_DB.prepare(
        "SELECT id FROM asset_categories WHERE id = ?1 AND tenant_id = ?2"
      ).bind(categoryId, ctx.tenantId).first();
      if (!category) return errorResponse("INVALID_CATEGORY", "The selected category is not available in this organisation.", 422, ctx.requestId);
    }

    await env.ASSETFLOW_DB.batch([
      env.ASSETFLOW_DB.prepare(
        `INSERT INTO assets (id, tenant_id, location_id, category_id, asset_code, name, description, manufacturer, model, service_interval_days, qr_token, created_by)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)`
      ).bind(id, ctx.tenantId, locationId, categoryId, assetCode, name, description, manufacturer, model, serviceInterval, qrToken, ctx.userId),
      env.ASSETFLOW_DB.prepare(
        `INSERT INTO audit_log (id, tenant_id, actor_id, action, entity_type, entity_id, request_id, details_json)
         VALUES (?1, ?2, ?3, 'asset.created', 'asset', ?4, ?5, ?6)`
      ).bind(crypto.randomUUID(), ctx.tenantId, ctx.userId, id, ctx.requestId, JSON.stringify({ assetCode, name })),
    ]);
    return json({ data: { id, assetCode, name, status: "active", qrToken }, requestId: ctx.requestId }, 201);
  } catch (error) {
    const message = String(error?.message || "");
    if (message.includes("UNIQUE")) {
      return errorResponse("ASSET_CODE_EXISTS", "An asset with this code already exists in this organisation.", 409, ctx.requestId);
    }
    return errorResponse("ASSET_CREATE_FAILED", "The asset could not be created.", 500, ctx.requestId);
  }
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: { "Allow": "GET, POST, OPTIONS" } });
}
