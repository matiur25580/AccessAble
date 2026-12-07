# AccessAble

Digital accessibility management for inclusive websites and applications.

AccessAble helps product and engineering teams coordinate accessibility audits, track WCAG findings, attach evidence references, assign remediation work, retest fixes and maintain an auditable accessibility improvement workflow.

## Technology
- React, TypeScript and Vite frontend
- Node.js, Express and TypeScript API
- MongoDB with Mongoose
- Zod environment validation, Pino structured logging, Helmet and explicit CORS
- Vitest and Supertest
- Docker Compose and GitHub Actions

## Getting started
1. Copy `.env.example` to `.env` and adjust values.
2. Start MongoDB locally (or use `docker compose up --build`).
3. Run `npm install`.
4. Run `npm run dev` to start the API and web workspaces.

API liveness: `GET /api/health/live`; readiness: `GET /api/health/ready`.

## Delivery plan
- **Milestone 1 — Engineering foundation:** MERN TypeScript monorepo, validated configuration, secure API baseline, frontend shell, tests, Docker and CI.
- **Milestone 2 — Accessibility governance:** tenant-aware workspaces, audit projects, WCAG findings registry, remediation workflow, evidence metadata and retest history.\n- **Milestone 3 — Structured audit runs:** repeatable manual WCAG checklist assessments, criterion-level outcomes, finding linkage and audit completion controls.\n- **Milestone 4 — Posture intelligence:** explainable portfolio-level scores derived from completed manual checks and unresolved finding severity, with transparent methodology.

Accessibility findings, assessments and posture scores support human review. This project does not claim automated legal compliance certification or replace expert accessibility testing. See `docs/MILESTONE-3.md` and `docs/MILESTONE-4.md` for feature scope and scoring boundaries.


---

## API and security references
- [API reference](docs/API.md)
- [Security test matrix and prioritized coverage gaps](docs/security-test-matrix.md)

## Enterprise project guide

### Product positioning
Product and engineering teams coordinate accessibility audits, WCAG findings, remediation, evidence references, retesting and posture review.

### Capability map
- Accessibility operations overview
- Audit project portfolio
- WCAG findings register
- Manual assessment workspace
- Remediation planning board
- Evidence reference library
- Fix verification and retest
- Accessibility posture intelligence
- Team assignment workspace
- Review and approval queue
- Accessibility reporting
- Audit history explorer

### Architecture and engineering approach
Build on the existing React, TypeScript, Express and MongoDB/Mongoose foundation. Keep domain rules and authorization in the API, validate untrusted input at boundaries, and preserve tenant scope and auditable workflow decisions where implemented.

### Security and operational guidance
- Keep production secrets outside source control; use managed secret injection and HTTPS.
- Apply least privilege, bounded pagination, validated lifecycle transitions and server-side authorization.
- Treat the frontend as a user-experience layer, not a security boundary.
- The feature and integration boundaries documented in the milestone notes remain authoritative.

### Quality gates
Run the repository's documented typecheck, test, lint/format and build commands before release. Verify CI against the exact commit being reviewed.

### Industry-aligned roadmap candidates
Potential future investments include SSO/MFA, lifecycle-based provisioning, event-driven integrations with retry/idempotency contracts, stronger observability and service objectives, accessibility verification, retention controls, recovery exercises and threat-model review. These are candidates, not claims of delivered functionality.

## Illustrative dashboard gallery
The 12 dashboard concepts below are arranged in a **single vertical column**. All records, counts and chart values are fictional sample data. These are illustrative mockups, not captured product screenshots, live metrics or proof that every pictured workflow is implemented.

![AccessAble — 12 illustrative dashboard concepts](docs/assets/dashboard-gallery.svg)

1. **Accessibility operations overview** — A concept view showing the workflow context, operational signals and review priorities for accessibility operations overview.
2. **Audit project portfolio** — A concept view showing the workflow context, operational signals and review priorities for audit project portfolio.
3. **WCAG findings register** — A concept view showing the workflow context, operational signals and review priorities for wcag findings register.
4. **Manual assessment workspace** — A concept view showing the workflow context, operational signals and review priorities for manual assessment workspace.
5. **Remediation planning board** — A concept view showing the workflow context, operational signals and review priorities for remediation planning board.
6. **Evidence reference library** — A concept view showing the workflow context, operational signals and review priorities for evidence reference library.
7. **Fix verification and retest** — A concept view showing the workflow context, operational signals and review priorities for fix verification and retest.
8. **Accessibility posture intelligence** — A concept view showing the workflow context, operational signals and review priorities for accessibility posture intelligence.
9. **Team assignment workspace** — A concept view showing the workflow context, operational signals and review priorities for team assignment workspace.
10. **Review and approval queue** — A concept view showing the workflow context, operational signals and review priorities for review and approval queue.
11. **Accessibility reporting** — A concept view showing the workflow context, operational signals and review priorities for accessibility reporting.
12. **Audit history explorer** — A concept view showing the workflow context, operational signals and review priorities for audit history explorer.
