# Database design
Use UUID PKs, timestamptz audit times, IST business dates, NUMERIC(20,2) money, higher precision for prices and ratios. All partnership-scoped entities carry partnership_id and enforce membership. Migrations via Alembic.
| Entity | Key fields / constraints |
|---|---|
| users | email unique, password_hash, display_name |
| user_sessions | user_id, token_hash, expiry, revoked_at |
| partnerships | name, currency, timezone, start_date |
| partnership_members | partnership_id, user_id unique pair; max two active under lock |
| partnership_invitations | token_hash unique, expiry, used_at |
| partnership_agreements / profit_sharing_versions | effective date, member ratios, dual approval, no overlap |
| daily_pnl | partnership_id, date, source mode, gross/charges/net, status, revision |
| trades | daily source FK, instrument, direction, option fields, quantity, prices, timestamps, status |
| trading_charges | source FK, category, nonnegative amount |
| capital_transactions | member, kind, amount positive, date, reference, status |
| approval_requests | source type/id/revision, submitter, reviewer, status, decision time; unique source revision |
| ledger_accounts | partnership, member optional, account type |
| ledger_transactions | source/revision unique, effective date, reversal_of, approval FK |
| ledger_entries | transaction/account FK, debit/credit, exactly one positive; balanced per transaction |
| partner_allocations | ledger transaction/member unique, ratio version, net and component amounts |
| attachments | private storage key, source, uploader, mime, size |
| notifications / outbox | recipient, event key unique, read_at, delivery state |
| audit_logs | actor, action, entity, before/after, timestamp |
| risk_settings / user_preferences | scoped settings |
| reconciliation_records | statement date, external balance, internal balance, difference |
Indexes on partnership/date/status, recipient/read state, source links. Use a daily-source registry or equivalent unique constraint to prevent manual/detail duplication. Preserve historical revisions; use partial unique indexes for active records. Enforce balanced postings in transaction and test database invariants.
```mermaid
erDiagram
 USERS ||--o{ PARTNERSHIP_MEMBERS : joins
 PARTNERSHIPS ||--o{ PARTNERSHIP_MEMBERS : has
 PARTNERSHIPS ||--o{ DAILY_PNL : records
 DAILY_PNL ||--o{ TRADES : contains
 PARTNERSHIP_MEMBERS ||--o{ CAPITAL_TRANSACTIONS : owns
 PARTNERSHIPS ||--o{ LEDGER_TRANSACTIONS : posts
 LEDGER_TRANSACTIONS ||--|{ LEDGER_ENTRIES : balances
 LEDGER_ACCOUNTS ||--o{ LEDGER_ENTRIES : receives
 LEDGER_TRANSACTIONS ||--o{ PARTNER_ALLOCATIONS : allocates
```

