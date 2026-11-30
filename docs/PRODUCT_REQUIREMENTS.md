# Product requirements
| ID | Requirement |
|---|---|
| R01 | Separate registration/login/logout, profile, password change/reset, secure sessions; create partnership and invite second member with expiring single-use token. |
| R02 | Onboarding: name, start date, currency, contributions, percentages totaling 100%, agreement notes; both confirm opening balances. |
| R03 | Dashboard: initial and contributed capital, recorded equity, today/week/month/year/all-time net P&L, gross profit/loss, charges, withdrawals, ROI, partner balances, recent activity and pending approvals. |
| R04 | Quick daily entry: date, gross profit/loss, itemized charges, notes, evidence, allocation preview. |
| R05 | Detailed closed trade: instrument, futures/options, call/put if applicable, strike, expiry, direction, entry/exit timestamps and prices, lot size/count, quantity, charges, strategy, notes, screenshots. |
| R06 | Capital deposits/withdrawals by member, date, method, reference, notes, evidence, status; no actual money movement. |
| R07 | Other partner approves/rejects submissions; no self approval; immutable approved records and correction/reversal workflow. |
| R08 | Individual balance, contributions, withdrawals, allocated gross profit/loss/charges and net P&L; historical balances. |
| R09 | Daily, Monday–Sunday weekly, calendar monthly and yearly reports, opening/closing equity, cash flows, P&L, partner shares, trading days and returns. |
| R10 | Calendar: profit/loss/break-even/no activity/pending; date detail and monthly navigation. |
| R11 | Analytics: cumulative P&L, equity, drawdown, daily and trade win rates, averages, best/worst, streaks, profit factor, charges, instrument/strategy performance when data supports it. |
| R12 | Search, sort, filter, pagination and detail views for journal, ledger, approvals and activity. |
| R13 | In-app notifications, unread counts, mark read/all, preferences, real-time updates or polling. |
| R14 | Private evidence uploads: PDF/images, size/type/content checks, authorized downloads. |
| R15 | PDF/XLSX/CSV reports and partner statements, matching backend totals, formula-injection protection. |
| R16 | Optional loss/drawdown/minimum capital alerts; informational only, no gamification. |
| R17 | Audit trail of submissions, approvals, changes, reversals and report generation; no secrets in logs. |
| R18 | Broker balance reconciliation with manually entered external balance and visible difference; no automatic adjustment. |
| R19 | Settings: theme, profile, notifications, risk limits, agreement changes requiring both partners. |
| R20 | Responsive accessible UI, loading/error/empty states, secure deployment and backup instructions. |
All date filters support today, week, month, last month, 30/90 days, year, all time and custom range. Pending values separate from approved totals. No paid service required locally. Password reset may use a documented local mail catcher; production requires configured mail delivery.
