# Acceptance criteria
## Mandatory scenario
| Event | Net P&L | A balance | B balance | Equity |
|---|---:|---:|---:|---:|
| Opening | 0 | 5000 | 5000 | 10000 |
| Profit 1000, charges 50 | 950 | 5475 | 5475 | 10950 |
| Loss 400, charges 20 | -420 | 5265 | 5265 | 10530 |
| A withdraws 500 | 0 | 4765 | 5265 | 10030 |
Gross profit 1000, gross loss 400, charges 70, net trading profit 530, each net allocation 265. Withdrawal not a loss. Both dashboards, ledger and exports match. Before each approval official balances unchanged.
## Additional tests
- Long entry 100 exit 110 quantity 50 => gross 500; short entry 110 exit 100 quantity 50 => gross 500; reverse price direction yields -500.
- Split ₹0.01 and -₹0.01: deterministic rounded shares sum exactly; repeat approval cannot post twice.
- Deposit ₹1000 by A increases only A and shared equity, not P&L or ratio.
- Concurrent withdrawals exceeding balance: at most valid amount approved; no duplicate postings under concurrent approvals.
- Self approval and cross-partnership read/write/download denied; expired invitation/session denied.
- Manual daily and detailed trade source cannot coexist; concurrent creation tested.
- Approved edit/delete denied; reversal exactly offsets original; replacement traceable.
- Monday/Sunday and month/year boundaries in IST; opening/closing balances and cash-flow-adjusted return correct; zero denominator N/A.
- No trade data: trade win rate N/A; no activity distinct from zero net day; cash flows not trading drawdown.
- Ratio changes require dual consent and never rewrite history.
- Attachment type/size/path checks; unauthorized download denied; CSV formula injection prevented.
- UI: mobile 375px and desktop 1440px, keyboard navigation, dark/light theme, reduced motion, loading/error/empty states, no fake values.
- E2E two browser sessions: registration, invite, opening contributions, profit, loss, withdrawal, approvals, reports, export and reconciliation.
- Clean Docker startup, migrations, backup/restore rehearsal, lint/typecheck/build, unit/integration/E2E results recorded honestly.
## Release checklist
All R01–R20 mapped to tests; no critical security or accounting defects; known limitations documented; secrets excluded; production mail/storage/hosting configuration verified separately. Do not label production-ready solely because local tests pass.
