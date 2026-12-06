# Milestone 3 — Structured Accessibility Assessment Campaigns

- `GET /api/assessments?projectId=:id&status=in_progress&page=1&limit=20` — tenant-scoped assessment list with computed coverage/conformance metrics.
- `POST /api/projects/:id/assessments` — create a human-led assessment with title, scope and 1–100 unique criterion codes/titles.
- `GET /api/assessments/:id` — assessment details and metrics.
- `PATCH /api/assessments/:id/status` — planned → in_progress → completed, or archive. Completion is blocked until all criteria are tested or marked not applicable.
- `PATCH /api/assessments/:id/criteria/:criterionId` — set result to pass/fail/not_applicable/not_tested, add notes and optionally link a finding from the same tenant and project.
- Coverage is tested criteria divided by total criteria. Conformance is pass divided by pass+fail; not-applicable and not-tested criteria are excluded.
- Writes require owner/admin/auditor (criterion results also allow engineer). Assessment changes are tenant-scoped and audit logged.
