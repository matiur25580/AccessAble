# Milestone 3 — Structured accessibility audit runs

## Capabilities
- Create a manual assessment run for an active tenant-owned audit project.
- Capture a bounded checklist of 1–80 WCAG criterion checks, preserving principle, title, result and assessor notes.
- Track draft → in-progress → completed lifecycle; completed runs are immutable through the checklist API.
- Link failed checks to findings that belong to the same organization and audit project.
- Prevent completion while any check remains untested or a failed check lacks a linked finding.
- Persist assessor, standard snapshot, start/completion timestamps and append audit events for creation, check changes and completion.
- Paginated tenant-scoped API and React checklist workspace.

## API
- `GET /api/audit-runs?page=1&limit=20`
- `POST /api/audit-runs` with projectId, title and 1–80 checks.
- `PATCH /api/audit-runs/:id/checks/:criterion` with result, notes and optional findingId.
- `POST /api/audit-runs/:id/complete`

Result values: not_tested, pass, fail, not_applicable. A linked finding must belong to the same tenant and project. Only owner, admin and auditor roles can create or complete runs; engineers can update checks. View access follows authenticated workspace membership.

## Boundaries
The included 10-item starter checklist is a convenience for manual review, not a complete WCAG test suite. No crawler, browser automation, assistive-technology simulation, legal certification or automated conformance decision is provided. Assessors remain responsible for selecting relevant criteria and recording evidence in the existing evidence-reference workflow.
