# UI design specification
Premium dark fintech aesthetic: charcoal/navy surfaces, emerald positive, red negative, blue neutral, amber pending. Suggested tokens: background #0B1220, surface #131E30, border #26354A, text #EAF0F8, muted #9AA9BD, positive #34D399, negative #FB7185. Light theme equivalent with accessible contrast. Use clean sans-serif, tabular numerals, 8px spacing system, 12px card radius. Desktop sidebar 240px collapses to 72px; mobile drawer. Top bar: partnership, date filter, quick entry, notifications, theme, profile. Avoid excessive gradients and glass. Motion 150–250ms, reduced-motion support. Never communicate P&L by color alone.
## Dashboard wireframe
```text
[TradeSync | Partnership]       [Date range] [+ Daily P&L] [Bell]
[Sidebar]  [Recorded equity] [Today P&L] [Week P&L] [Month P&L]
           [Gross profit] [Gross loss] [Charges] [Net P&L]
           [Equity curve................] [Partner balances]
           [Daily P&L bars..............] [Pending approvals]
           [Monthly performance.........] [Recent activity]
```
On mobile stack cards, keep quick entry prominent, horizontal scroll only for dense tables. Dashboard charts have tooltips, accessible labels, no invented data. Partner cards show contributions, net allocation, withdrawals, balance and 50% share. Quick entry modal: date, profit, loss, itemized charges, notes/evidence, live preview, save draft/submit. Server recalculates.
## Page specifications
- Login/onboarding: focused form, invitation acceptance, opening contribution confirmation.
- Journal: filter toolbar, quick/detailed tabs, date/instrument/direction/quantity/net/status table, detail drawer.
- Daily P&L: date list, opening/closing equity, source type, charge breakdown and allocations.
- Calendar: seven columns Monday first; date and signed P&L; click opens detail drawer; pending marker; monthly total.
- Analytics: date controls, equity/cumulative/drawdown charts, win-rate and profit-factor cards, instrument/strategy breakdown only with detail data.
- Capital: contribution and withdrawal cards, partner selector, transaction form and history.
- Partnership: two member cards, agreement history, invitation status, ratio-change request.
- Transactions: ledger table, filters, reconciliation difference and linked source details.
- Approvals: pending queue, evidence preview, financial impact, approve/reject with confirmation; own submission read-only.
- Reports: period picker, preview, PDF/XLSX/CSV buttons, internal-statement disclaimer.
- Activity: chronological audit timeline with actor and changed fields.
- Notifications: unread filter and mark read; Settings: theme, account, risk thresholds, notification preferences.
Every page: loading skeleton, empty state with useful action, retryable error, keyboard focus, validation messages and success feedback. No hardcoded sample numbers in production.
