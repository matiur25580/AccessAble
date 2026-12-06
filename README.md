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
- **Milestone 2 — Accessibility governance:** tenant-aware workspaces, audit projects, WCAG findings registry, remediation workflow, evidence metadata and retest history.

Accessibility findings and scores support human review. This project does not claim automated legal compliance certification or replace expert accessibility testing.

## Milestone 3 — structured accessibility assessment campaigns

- Create tenant-scoped, project-linked assessment campaigns with explicit scope and a bounded criterion checklist.
- Record human test outcomes per criterion: pass, fail, not applicable or not tested.
- Track test coverage separately from conformance percentage; not-applicable items are excluded from the conformance denominator.
- Enforce campaign lifecycle and require every criterion to be tested or marked not applicable before completion.
- Link a criterion to a finding only when the finding belongs to the same tenant and project. All mutations are audit logged.
