# AccessAble architecture — Milestone 1

## Workspace layout
- `apps/web`: React, TypeScript and Vite accessibility operations workspace.
- `apps/api`: Express and TypeScript API with Mongoose persistence.
- `docs`: architecture and delivery notes.

## Baseline decisions
- Environment values are parsed and validated before the API starts.
- MongoDB connection lifecycle is explicit; readiness reflects connection state.
- Helmet, explicit CORS, bounded JSON parsing and structured redacted logging are enabled.
- Health endpoints distinguish process liveness from database readiness.
- API errors use a stable JSON envelope; validation failures do not expose request values.
- CI validates typecheck, tests, production dependency audit and builds.
- Docker Compose provides a local MongoDB, API and static frontend.

## Milestone boundaries
This foundation intentionally contains no authentication, tenant model, audit engine, WCAG registry or evidence upload flow. Those are introduced in Milestone 2 with tenant-boundary tests and secure evidence metadata references. Automated accessibility conformance certification is out of scope.
