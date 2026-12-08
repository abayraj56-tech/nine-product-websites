# AssetFlow API foundation

Base path: `/api`. JSON responses use `Cache-Control: no-store`.

## Authentication adapter contract

Bind a trusted Cloudflare Worker service as `ASSETFLOW_IDENTITY` in the Pages Functions runtime. The application calls its service binding at `GET https://identity.internal/v1/session`, forwarding only the browser's Cookie and Authorization headers.

The identity service must validate the credential cryptographically or against the identity provider and return:
```json
{ "provider": "configured-provider-id", "subject": "stable-immutable-subject" }
```
Return 401 for no/invalid session. Never return identity fields copied from untrusted client headers. The app maps provider + subject to its local user row, then verifies active membership in the organisation selected by `X-AssetFlow-Organisation: organisation-slug`. That slug is only a selector; it is not proof of access.

Until `ASSETFLOW_IDENTITY` and D1 are configured, business APIs fail closed. This is intentional.

## Endpoints

- `GET /api/health` — non-sensitive deployment readiness.
- `GET /api/assets?limit=25&offset=0&q=...` — tenant-scoped asset list.
- `POST /api/assets` — create asset; owner/admin/manager membership required.
- `GET /api/admin/summary` — owner/admin/manager summary.

Asset creation JSON:
```json
{
  "assetCode": "PUMP-001",
  "name": "Transfer pump",
  "manufacturer": "Example manufacturer",
  "model": "PX-100",
  "locationId": null,
  "categoryId": null,
  "serviceIntervalDays": 90
}
```

The API generates the opaque QR token server-side. QR labels should encode an application URL containing that token, not a database ID. Treat the token as an identifier, not as an authentication credential.

## Authorisation responsibilities still to implement

- Identity provider setup, sign-in/out, recovery, MFA and session rotation.
- Identity service deployment and secure session validation.
- Permission matrix and route-by-route role policy review.
- CSRF protection for cookie-authenticated state changes and strict origin checks.
- Rate limits, abuse controls and account lifecycle.
- Security review, automated tests and penetration testing.

The current role check in the asset create and summary handlers is a minimal server-side baseline, not a complete permission system. Expand and test it before production.
