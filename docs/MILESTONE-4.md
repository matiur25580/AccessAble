# Milestone 4 — Accessibility posture intelligence

## Capabilities
- Tenant-scoped portfolio overview across up to 200 audit projects.
- Aggregates completed manual checklist results and unresolved finding severity counts per project.
- Deterministic, explainable posture score and band; includes pass rate, assessed check count and finding penalty.
- Portfolio summary for open and critical findings, completed audit runs and average score across assessed projects.
- React posture dashboard exposes the underlying metrics and methodology for human review.
- Role-gated read access for all workspace roles; no organization identifier is accepted from the client.

## Scoring methodology
For each project with at least one completed manual check:
1. Calculate pass rate = passed checks / (passed + failed checks) × 100. Not-applicable checks are excluded.
2. Subtract an unresolved finding penalty: critical 18 points, high 10, medium 5 and low 2 points each.
3. Cap the total penalty at 60 and clamp the final score to 0–100.

Bands: strong (85–100), moderate (65–84), elevated (40–64), critical (0–39). Projects without completed pass/fail checks are marked unassessed rather than receiving an invented score.

## API
- `GET /api/assurance/overview`

The endpoint returns methodology, coverage/cap metadata, portfolio totals and project-level breakdowns. Projects are sorted by lowest posture score first, with unassessed projects last.

## Limitations
This is an operational prioritization heuristic based only on completed human-recorded checklist results and unresolved finding records. It is not an automated accessibility scan, statistical prediction, complete WCAG evaluation, legal opinion or certification. Results depend on assessment quality and finding completeness. The 200-project cap bounds query and response size; no cross-currency or external analytics integrations are involved.
