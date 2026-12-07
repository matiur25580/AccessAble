# AccessAble security test matrix

This document distinguishes existing automated evidence from remaining test gaps. A missing-token smoke test does not establish cross-tenant isolation or authenticated role enforcement.

## Existing automated evidence

| Area | Current evidence | Remaining gap |
|---|---|---|
| API foundation | Liveness and standard 404 response tests | Readiness behavior and HTTP security headers |
| Authentication | Auth middleware verifies signed/expiring tokens and rechecks active membership and role | HTTP tests for invalid, expired, tampered tokens and suspended membership |
| Tenant scoping | Project, finding, evidence, retest, audit and audit-run queries include organization scope; project/finding links are checked against tenant | Two-organization integration tests covering every resource path |
| Role authorization | Route middleware and owner/admin-only risk acceptance | Authenticated role-by-route matrix |
| Finding workflow | Direct verification is blocked; retest required; state transitions constrained | Full HTTP transition matrix and audit actor assertions |
| Evidence references | Zod validation requires HTTPS URL and rejects embedded credentials | URL edge cases, hash metadata and tenant access integration |
| Manual audits | Completion requires all checks assessed and failed checks linked to findings | HTTP tests for pending checks, unlinked failures and foreign-tenant finding links |
| Posture scoring | Unit tests cover unassessed state, severity penalty, cap and score bands | Boundary and aggregate endpoint tenant/cap tests |
| Session lifecycle | Refresh tokens are digested, expire and rotate by revoking the presented token | HTTP replay, expiry, logout and concurrent refresh tests |

## Protected route groups covered by missing-token smoke tests

- `GET /api/auth/me`
- Dashboard and projects list/create/status update
- Findings list/create/detail/update
- Evidence reference and retest creation
- Audit event history
- Manual audit-run list/create/check update/completion
- Portfolio assurance overview

These tests assert that unauthenticated requests are rejected before protected handlers execute. They do not prove authenticated role behavior or tenant isolation.

## Prioritized follow-up

### P0 — authorization and tenant boundaries
1. Seed two organizations and assert no project, finding, evidence, retest, audit run or audit event can be read, changed, linked or inferred across tenants.
2. Exercise owner/admin/auditor/engineer/viewer against every route, including risk acceptance and audit history.
3. Verify suspended membership and changed role invalidate existing access tokens.

### P1 — workflow and session integrity
1. Test all finding state transitions, require passing retest for verification, and ensure audit events record the correct actor.
2. Test audit-run completion with pending checks, failed unlinked criteria, and cross-project/cross-tenant finding references.
3. Test refresh-token replay, expiry, logout revocation and concurrent rotation.

### P2 — input and operational hardening
1. Test evidence URL protocol, embedded credentials, maximum lengths and SHA-256 format.
2. Test pagination bounds, malformed identifiers, readiness and CORS/security headers.
3. Add aggregate endpoint cap and scoring boundary tests.

## CI validation

```sh
npm run typecheck
npm test
npm run build
```

The configured GitHub Actions workflow is authoritative for required checks. Do not claim a security property as tested until the corresponding automated test is committed and passing.
