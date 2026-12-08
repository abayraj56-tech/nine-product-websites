import { errorResponse, requestId } from "./http.js";

/**
 * Authentication integration seam.
 *
 * Bind a dedicated Cloudflare Worker service as ASSETFLOW_IDENTITY.
 * That service must validate the incoming session/token and return a verified
 * identity JSON document: { "provider": "your-idp", "subject": "stable-id" }.
 *
 * Do not trust identity, role, user ID or tenant ID headers from the browser.
 * This adapter forwards only Cookie and Authorization to the trusted service
 * binding. Until it is configured, all business APIs fail closed with 503.
 */
export async function requireContext(request, env, allowedRoles = null) {
  const rid = requestId(request);
  if (!env.ASSETFLOW_DB) {
    return { response: errorResponse("DATABASE_NOT_CONFIGURED", "The AssetFlow database is not configured.", 503, rid) };
  }
  if (!env.ASSETFLOW_IDENTITY || typeof env.ASSETFLOW_IDENTITY.fetch !== "function") {
    return { response: errorResponse("IDENTITY_NOT_CONFIGURED", "Authentication is not configured yet. The API is locked until the identity service is connected.", 503, rid) };
  }

  const forwarded = new Headers();
  for (const name of ["cookie", "authorization"]) {
    const value = request.headers.get(name);
    if (value) forwarded.set(name, value);
  }

  let identityResponse;
  try {
    identityResponse = await env.ASSETFLOW_IDENTITY.fetch(
      new Request("https://identity.internal/v1/session", { method: "GET", headers: forwarded })
    );
  } catch {
    return { response: errorResponse("IDENTITY_UNAVAILABLE", "The identity service is unavailable.", 503, rid) };
  }

  if (identityResponse.status === 401 || identityResponse.status === 403) {
    return { response: errorResponse("UNAUTHENTICATED", "A valid sign-in is required.", 401, rid) };
  }
  if (!identityResponse.ok) {
    return { response: errorResponse("IDENTITY_ERROR", "The identity service could not verify this session.", 503, rid) };
  }

  let identity;
  try {
    identity = await identityResponse.json();
  } catch {
    return { response: errorResponse("IDENTITY_BAD_RESPONSE", "The identity service returned an invalid response.", 503, rid) };
  }
  if (!identity || typeof identity.provider !== "string" || typeof identity.subject !== "string" ||
      !identity.provider.trim() || !identity.subject.trim()) {
    return { response: errorResponse("IDENTITY_BAD_RESPONSE", "The identity service response is missing a verified subject.", 503, rid) };
  }

  const orgSlug = (request.headers.get("x-assetflow-organisation") || "").trim().toLowerCase();
  if (!orgSlug || orgSlug.length > 80) {
    return { response: errorResponse("ORGANISATION_REQUIRED", "Select an organisation to continue.", 400, rid) };
  }

  let membership;
  try {
    membership = await env.ASSETFLOW_DB.prepare(
      `SELECT u.id AS user_id, u.email, u.display_name, m.tenant_id, m.role, o.name AS organisation_name, o.slug AS organisation_slug
       FROM users u
       JOIN memberships m ON m.user_id = u.id
       JOIN organisations o ON o.id = m.tenant_id
       WHERE u.identity_provider = ?1 AND u.identity_subject = ?2
         AND u.status = 'active' AND m.status = 'active' AND o.status = 'active'
         AND o.slug = ?3
       LIMIT 1`
    ).bind(identity.provider, identity.subject, orgSlug).first();
  } catch {
    return { response: errorResponse("DATABASE_QUERY_FAILED", "The account context could not be loaded.", 503, rid) };
  }

  if (!membership) {
    return { response: errorResponse("ORGANISATION_ACCESS_DENIED", "You do not have an active membership in this organisation.", 403, rid) };
  }
  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    return { response: errorResponse("INSUFFICIENT_ROLE", "Your role does not permit this action.", 403, rid) };
  }

  return {
    context: {
      requestId: rid,
      userId: membership.user_id,
      email: membership.email,
      displayName: membership.display_name,
      tenantId: membership.tenant_id,
      organisationName: membership.organisation_name,
      organisationSlug: membership.organisation_slug,
      role: membership.role,
    },
  };
}
