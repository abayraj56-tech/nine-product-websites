# AssetFlow — commercial application foundation

## Scope and branch safety

This implementation is on the isolated `assetflow-application` branch. The live `main` branch and portfolio landing page are not changed. Merge only after review and tests.

## Architecture

- Static web UI served by Cloudflare Pages.
- Pages Functions API under `functions/api`.
- D1 relational store with tenant-aware records and integrity triggers.
- R2 private object storage planned for evidence uploads.
- Dedicated identity service connected through a Cloudflare Worker service binding.
- Optional AI adapter; normal workflows must remain usable when AI is disabled.

## Implemented foundation in this branch

- Initial D1 schema for organisations, users, memberships, locations, categories, assets, inspections, inspection questions/responses, work orders, events, evidence metadata, audit log and notification outbox/preferences.
- Additional D1 triggers to prevent cross-organisation references for key relationships.
- Shared JSON/error/request parsing helpers with request-size limits and safe response headers.
- Fail-closed identity integration seam. No business API is accessible until D1 and the trusted identity service are configured.
- Tenant membership resolution from verified identity provider + subject, with organisation membership checked in D1.
- Tenant-scoped asset list/create API; server-generated opaque QR token; audit event written with asset creation.
- Tenant-scoped administrator summary endpoint.
- Administrator dashboard preview reads from the API and displays no fabricated sample customer data.
- API and Cloudflare environment integration documentation.

## Authentication and authorisation hand-off

The application intentionally does not implement the identity provider or full authorisation system. The owner will supply those parts. The integration contract is in `API-CONTRACT.md`.

Bind a trusted Cloudflare Worker service as `ASSETFLOW_IDENTITY`. It must validate credentials and return only a verified `provider` and immutable `subject`. Do not trust identity or role headers supplied by the browser. The app maps that identity to a local user and checks active organisation membership in D1. Extend the minimal role checks into a documented permission matrix and test every route.

## Cloudflare Pages configuration

For the dedicated AssetFlow Pages project:
- Root directory: `sites/assetflow`
- Build command: blank
- Build output directory: `.`

This is important: the `functions/` folder must be at the Pages project root to be discovered. A repository-root project with output directory `sites/assetflow` serves the static files but does not discover the nested Pages Functions directory. Do not change the separate portfolio Pages project.

## Required Cloudflare resources

- D1 database binding: `ASSETFLOW_DB`
- Worker service binding: `ASSETFLOW_IDENTITY`
- Later: private R2 bucket binding `ASSETFLOW_FILES`

Apply migrations in order. Keep preview and production data separate. Add secrets only in Cloudflare's secret manager; never commit credentials.

## Remaining build stages

1. Owner-provided identity provider, sessions, recovery, MFA and authorisation policy.
2. Organisation onboarding, invitations, user management and permission administration.
3. Complete asset lifecycle, QR label printing, bulk import/export and locations.
4. Versioned inspection templates, mobile workflows, offline drafts and evidence uploads.
5. Fault intake, work-order lifecycle, assignment, scheduling and repair history.
6. Notifications, escalation policies and in-app inbox.
7. Reporting, exports, audit views, retention and customer support tools.
8. Optional AI assistant with human review; AI cannot pass safety inspections or close safety-critical actions.
9. Automated tests, threat modelling, tenant-isolation tests, security review, backup/restore drills and production readiness review.

## Production release gate

Do not onboard real customer data until authentication and authorisation are implemented and independently tested; CSRF/origin controls, rate limiting, secure uploads, retention/deletion, backup/restore, privacy terms and incident response are also in place.
