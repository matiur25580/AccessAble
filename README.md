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
