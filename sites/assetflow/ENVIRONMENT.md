# AssetFlow Cloudflare environment

Configure these under the AssetFlow Pages project, not the portfolio Pages project.

## Required bindings

| Binding | Type | Purpose |
|---|---|---|
| `ASSETFLOW_DB` | D1 database | Business records |
| `ASSETFLOW_IDENTITY` | Worker service binding | Trusted identity/session verification |

## Optional later binding

| Binding | Type | Purpose |
|---|---|---|
| `ASSETFLOW_FILES` | R2 bucket | Private inspection photos and attachments |

## Project build settings

For a dedicated AssetFlow Pages project using this repository:
- Root directory: `sites/assetflow`
- Build command: blank (static site; no build step)
- Build output directory: `.`

This makes `functions/` the Pages Functions directory. The existing project configured with root at repository root and output `sites/assetflow` will publish the static site but will not discover `sites/assetflow/functions` as the Functions directory. Change only the dedicated AssetFlow project after checking its deployment settings; never change the portfolio project.

## Migration

Apply `migrations/0001_initial_schema.sql` to the D1 database before connecting the API. Keep production and preview databases separate. Back up before applying later migrations.

Do not commit secrets, provider client secrets, signing keys, API tokens or real customer data to Git.
