/**
 * AssetFlow API health endpoint.
 * Does not expose secrets, account data, or infrastructure identifiers.
 * Add a D1 binding named ASSETFLOW_DB in Cloudflare before enabling data APIs.
 */
export async function onRequestGet({ env }) {
  const databaseConfigured = Boolean(env.ASSETFLOW_DB);
  return Response.json(
    {
      service: "assetflow-api",
      status: databaseConfigured ? "ready-for-database-check" : "setup-required",
      databaseConfigured,
      version: "0.1.0",
    },
    {
      status: databaseConfigured ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
