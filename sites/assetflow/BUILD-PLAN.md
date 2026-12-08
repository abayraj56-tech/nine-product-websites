# AssetFlow — commercial application build plan

## Current state

The public site in this folder is a product preview. The application backend is not yet production-ready. This branch is isolated as `assetflow-application`; it does not change the live `main` branch.

## Target architecture

- Cloudflare-hosted web interface.
- Server-side API with authentication and authorisation.
- Cloudflare D1 for relational business records.
- Cloudflare R2 for inspection evidence and attachments.
- Optional AI provider behind a server-side adapter; normal workflows must continue without AI.
- Tenant isolation: every business record belongs to an organisation, and the server derives tenant membership from a verified session.
- Audit trail for important create/update/delete and workflow actions.

Cloudflare currently recommends Workers for new full-stack applications. Pages can still host the static interface and Pages Functions with supported bindings, but the API/runtime choice must be confirmed before production deployment.

## Stages

1. Foundation: schema, environment configuration, health checks, threat model, data retention and backup plan.
2. Identity: external identity provider, verified sessions, organisation onboarding, invitations, MFA support, role-based access.
3. Asset register: categories, locations, asset lifecycle, QR tokens, printable labels, import/export.
4. Inspections: versioned templates, required questions, offline draft queue, evidence uploads, submit/review workflow.
5. Maintenance: fault reports, triage, priorities, assignments, due dates, work orders, repair history.
6. Operations: recurring schedules, notifications, escalation rules and in-app inbox.
7. Reporting: dashboards, CSV/PDF exports, audit history, SLA and maintenance-cost reporting.
8. AI: optional assistant for summarisation, trend detection and drafting; no AI authority to mark safety checks as passed or close work orders.
9. Production hardening: tenant-isolation tests, authorisation tests, rate limits, CSRF protections, secure headers, upload validation, malware scanning strategy, backup/restore test, privacy notices, terms, support and incident response.

## Cloudflare resources required

- D1 database binding named `ASSETFLOW_DB`.
- R2 bucket binding named `ASSETFLOW_FILES` for evidence objects.
- Secrets for the selected identity provider and email delivery provider, added only through Cloudflare Secrets (never committed to Git).
- A production identity provider and transactional email service selected before enabling customer registration.

## Security rules

- Do not store plaintext passwords.
- Do not trust tenant IDs, user IDs or roles sent by the browser.
- Enforce tenant membership and role permissions on every API request.
- Use prepared SQL statements and strict input validation.
- Keep uploaded files private; use short-lived authorised access.
- Avoid storing unnecessary personal data; define retention and deletion procedures.
- Keep secrets out of source control and logs.
- AI is optional and must not make safety-critical decisions.

## Deployment notes

The Pages Functions `functions/` directory must be at the root of the Pages project. For this subdirectory project, configure the AssetFlow Pages project with root directory `sites/assetflow` and output directory `.`. Add D1 and R2 bindings in Cloudflare and redeploy. Do not change the main portfolio project.
