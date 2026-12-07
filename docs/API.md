# AccessAble API reference

Base path: `/api`. JSON endpoints return the documented resource or a stable JSON error envelope. Protected endpoints require `Authorization: Bearer <accessToken>`.

## Health

| Method | Path | Access | Behavior |
|---|---|---|---|
| GET | `/health/live` | Public | Process liveness |
| GET | `/health/ready` | Public | Database readiness; 503 while MongoDB is disconnected |

## Authentication and sessions

| Method | Path | Access | Contract |
|---|---|---|---|
| POST | `/auth/register` | Public | `{name,email,password,organizationName}`; creates user, organization, owner membership and session |
| POST | `/auth/login` | Public | `{email,password}`; chooses the earliest-created active membership and issues tokens |
| POST | `/auth/refresh` | Public, refresh token required | `{refreshToken}`; revokes the presented session and issues a replacement |
| POST | `/auth/logout` | Public | `{refreshToken}`; revokes matching active session; 204 |
| GET | `/auth/me` | Bearer token | Current user, organization and role |

Registration requires a 2–100 character name, valid email, 12–128 character password and 2–120 character organization name. Passwords are scrypt-hashed with a random salt. Access tokens are HMAC-SHA256 signed and expire after 15 minutes. Refresh tokens are opaque random values stored as SHA-256 digests, expire after 30 days and are single-use during rotation. Membership status and role are rechecked on every protected request.

## Accessibility workspace

All routes below require an active organization membership. The server derives tenant scope from the signed principal, not from caller-supplied organization IDs.

| Method | Path | Roles | Behavior |
|---|---|---|---|
| GET | `/dashboard` | All active roles | Active projects, open/critical/verified findings and recent findings |
| GET | `/projects` | All active roles | List organization audit projects |
| POST | `/projects` | owner, admin, auditor | Create a project |
| PATCH | `/projects/:id` | owner, admin, auditor | Update project status: active, paused or completed |
| GET | `/findings` | All active roles | Paginated findings; optional projectId, status and severity filters |
| POST | `/findings` | owner, admin, auditor | Create a finding linked to an active project in this organization |
| GET | `/findings/:id` | All active roles | Finding with evidence references and retest history |
| PATCH | `/findings/:id` | owner, admin, auditor, engineer | Update finding fields and allowed workflow status |
| POST | `/findings/:id/evidence` | owner, admin, auditor, engineer | Add evidence metadata/reference (no file upload) |
| POST | `/findings/:id/retests` | owner, admin, auditor, engineer | Record pass/fail retest for a ready-for-retest finding |
| GET | `/audit` | owner, admin | Organization audit events, 25 per page |
| GET | `/audit-runs` | All active roles | Paginated manual audit runs (default 20, maximum 50) |
| POST | `/audit-runs` | owner, admin, auditor | Create a manual checklist run for an active project |
| PATCH | `/audit-runs/:id/checks/:criterion` | owner, admin, auditor, engineer | Update a criterion result, notes and optional linked finding |
| POST | `/audit-runs/:id/complete` | owner, admin, auditor | Complete only when all checks are assessed and every failed criterion links to a finding |
| GET | `/assurance/overview` | owner, admin, auditor, engineer, viewer | Portfolio assurance, completed manual audit metrics and explainable posture scores |

Project creation accepts name, description, productUrl, environment (production/staging/development) and standard (WCAG-2.1-AA, WCAG-2.2-AA, WCAG-2.1-AAA or WCAG-2.2-AAA). Findings capture a WCAG criterion, principle, severity, page URL, description, reproduction steps and impact. Finding statuses are open, triaged, in_progress, ready_for_retest, verified, reopened and accepted_risk. A finding cannot be set to verified directly: it must enter ready_for_retest and receive a passing retest. Only owner/admin may accept risk.

Evidence metadata accepts fileName, mediaType, HTTPS referenceUrl without embedded credentials, optional SHA-256 and note. The API stores a reference; it does not receive or store file bytes.

Manual audit runs contain 1–80 checklist criteria. Each check result is not_tested, pass, fail or not_applicable. A linked finding must belong to the same organization and project. Completion rejects pending checks and failed checks without a linked finding.

## Assurance posture intelligence

The overview aggregates up to 200 organization projects, unresolved findings and completed manual checklist results. Posture score = pass rate from completed manual pass/fail checks minus an unresolved-finding penalty (critical 18, high 10, medium 5, low 2 points each; maximum penalty 60). Not-applicable checks are excluded. Projects without completed pass/fail checks remain unassessed (null score). Results include the methodology, scope, summary, finding severity counts, audit run counts and project posture.

This is an explainable portfolio heuristic based on recorded manual checks and unresolved findings. It is not automated accessibility testing, legal compliance certification or a guarantee of WCAG conformance.

## Roles, tenant boundary and errors

Roles: owner, admin, auditor, engineer and viewer. Authentication verifies the signed access token and expiry, then checks active membership and current role. Resource reads/writes are scoped by the authenticated organization. Cross-tenant project/finding references are not accepted for creation or linking.

Common errors: 401 `UNAUTHORIZED`; 403 `MEMBERSHIP_REQUIRED` or `FORBIDDEN`; 400 `VALIDATION_ERROR` or `INVALID_IDENTIFIER`; 404 `NOT_FOUND` and resource-specific not-found codes; 409 for duplicate email, invalid workflow transitions, retest prerequisites or incomplete audit runs; 500 `INTERNAL_ERROR`. Readiness returns 503 when MongoDB is disconnected.

## Integration boundaries

No automated browser scanner, third-party accessibility certification, identity provider/SSO, evidence file storage, ticketing integration or outbound notification delivery is implemented. Evidence is represented by safe HTTPS metadata references. Accessibility findings and posture require human review and do not replace expert testing.
