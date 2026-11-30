# TradeSync implementation plan

TradeSync is a private INR record book for two F&O partners. PostgreSQL is the source of approved balances, ledger postings and reporting. The Next.js app calls versioned FastAPI endpoints through a same-origin proxy. Authentication, authorization and financial writes are enforced by the backend. Pending values are separate from approved totals.

The documents agree on the release scope. The approval workflow describes correction requested as a workflow state, while the product and financial rules make approved records immutable. Implement correction requests as linked workflow records and preserve each original posting until an approved reversal offsets it. Resolve any arithmetic or business rule that the specifications leave ambiguous before shipping the affected feature.

## Ordered delivery and gates

| Phase | Implementation | Verification gate |
| --- | --- | --- |
| 1 | Next.js and FastAPI layout, PostgreSQL baseline, Alembic, Compose, private volume, health/readiness, CI | Stack healthy, migration at head, lint, typecheck, tests and production builds |
| 2 | Argon2 credentials, revocable rotating sessions, cookie and CSRF defenses, reset mail, scoped memberships, invitation and opening agreement confirmations | Two independent users join and confirm opening terms. Test expiry, replay, CSRF, self/foreign access and member capacity |
| 3 | Daily manual and detailed closed trades, actual itemized charges, Decimal math, daily source registry and revision support | Test long/short, charges and competing manual/detailed inserts in PostgreSQL |
| 4 | Double-entry ledger, capital, allocations, atomic approval, reversal/replacement, prospective ratios and reconciliation | Test the exact mandatory sequence, rounding including negative paise, repeat/concurrent approval, overdraft, immutable revisions and exact reversal |
| 5 | Dashboard, member balances, reports, date filters and historical queries | Both accounts and every report reconcile to the ledger. Verify IST boundaries, Dietz return and nonpositive denominator |
| 6 | Calendar, analytics and informational risk alerts | Verify no activity vs. zero, source-specific statistics, profit factor and cash-flow-neutral drawdown |
| 7 | Private attachments, notifications, audit, CSV/XLSX/PDF exports and record navigation | Test access, content/type/size limits, export parity and formula injection |
| 8 | Complete responsive fintech UI, themes, focus, motion and page states | Review at 375px and 1440px. Test keyboards, light/dark, reduced motion and real data states |
| 9 | Security, performance and end-to-end release tests | Two isolated Playwright sessions complete onboarding through export and reconciliation. Exercise concurrent writers in PostgreSQL |
| 10 | Production configuration, deployment documentation and backup/restore | Verify clean installation and a restored snapshot. External deployment requires explicit permission |

## Requirement-to-test map

| Requirement | Planned executable coverage | Phase |
| --- | --- | --- |
| R01 | Register, log in/out, edit profile, change/reset password, session rotation/revocation and expiring single-use invitations | 2, 9 |
| R02 | Validate contribution/ratio inputs and dual confirmation with no premature opening posting | 2, 4, 9 |
| R03 | Compare all dashboard totals, date presets and pending activity across both sessions | 5, 9 |
| R04 | Save and submit manual day with charges and preview, then reconcile approved ledger | 3, 4, 7, 9 |
| R05 | Validate closed futures/options fields, long and short results, lot quantity, charges and attachments | 3, 7, 9 |
| R06 | Check deposit isolation, withdrawal balance and competing approvals, references and evidence | 4, 7, 9 |
| R07 | Deny self approval and approved edits, assert one posting, exact reversal and replacement links | 4, 9 |
| R08 | Reconcile components and historical partner balances including signed rounding | 4, 5, 9 |
| R09 | Verify IST period boundaries, opening and closing, partner totals, Dietz and zero denominator | 5, 9 |
| R10 | Verify Monday-first navigation and the five activity states | 6, 8 |
| R11 | Verify cumulative metrics, streaks, drawdown, win rates, profit factor and detail-only breakdowns | 6 |
| R12 | Test scoped pagination, filters, sorting and links in journal, ledger, approvals and activity | 3, 4, 7, 8 |
| R13 | Verify outbox deduplication, unread count, mark read/all, polling and preferences | 4, 7 |
| R14 | Reject suspicious files/paths and deny downloads outside the partnership | 7, 9 |
| R15 | Parse exported PDF/XLSX/CSV and compare reports, statements and formula safety | 7, 9 |
| R16 | Validate thresholds and informational loss/equity/drawdown alerts | 6 |
| R17 | Verify actor, event, diff and secret exclusion for all audited workflow types | 4, 7, 9 |
| R18 | Verify external versus recorded equity difference and unchanged ledger on reconciliation | 4, 9 |
| R19 | Persist preferences, test dual agreement consent and prospective date selection | 2, 4, 6, 7, 8 |
| R20 | Test responsive keyboard and state coverage, clean startup and backup/restore | 1, 8, 9, 10 |

The mandatory release fixture covers ₹5,000 each at opening, a ₹1,000 gain with ₹50 charges, a ₹400 loss with ₹20 charges, and A withdrawing ₹500. Final balances are ₹4,765 and ₹5,265, equity is ₹10,030, approved net trading P&L is ₹530 and each allocation is ₹265. Preserve the full intermediate scenario from the acceptance document.

