# Development roadmap
Each phase: read relevant specs, implement, migrate, run tests, update status and report blockers. Do not mark complete on unexecuted tests.
| Phase | Deliverables | Gate |
|---|---|---|
| 1 | Architecture, monorepo, Docker, DB, migrations, health, CI foundation | services healthy, lint/build/test |
| 2 | Auth, invitations, onboarding, membership authorization | two users join securely |
| 3 | Quick P&L and detailed journal, source exclusivity | long/short/charges tests |
| 4 | Ledger, approvals, capital, allocations, reversal, reconciliation | exact financial acceptance test and concurrency tests |
| 5 | Dashboard, individual balances, daily/weekly/monthly/yearly reports | all totals reconcile |
| 6 | Calendar, analytics, risk settings | metrics and date-boundary tests |
| 7 | Notifications, evidence, audit, exports | access and export parity tests |
| 8 | Premium responsive UI, themes, motion, accessibility | mobile/desktop browser review |
| 9 | Security and end-to-end tests, performance, bug fixes | all critical tests pass |
| 10 | Deployment configuration, backups/restore, documentation | clean install verified; no external deployment without approval |
Phase prompt template: Read AGENTS.md and relevant docs; inspect current status; implement Phase N and dependencies only; execute verification gates; report actual outputs, files, migrations, limitations and next steps. Maintain traceability R01–R20. Use Playwright for two independent browser sessions. Use real PostgreSQL for financial concurrency tests.
