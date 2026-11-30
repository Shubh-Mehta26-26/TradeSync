# Architecture
Next.js App Router + TypeScript + Tailwind + shadcn/ui + Framer Motion + Recharts + TanStack Query/Table + React Hook Form/Zod. FastAPI + Pydantic + SQLAlchemy + Alembic + PostgreSQL. Modular monolith, not microservices. Docker Compose frontend/backend/db/private file volume. Use same-origin frontend proxy for API and cookies. Argon2 password hashes; short-lived sessions/rotating refresh tokens, HttpOnly Secure production cookies, CSRF defenses, rate limits, revocation. Local development cookie settings explicitly isolated. Authorization on every object and partnership; do not trust client membership IDs. Private attachment storage, authenticated downloads. Outbox for notifications; polling acceptable, SSE optional. Structured logs without credentials. Health/readiness checks, CI lint/typecheck/tests/build/migrations. Production hosting options Vercel + Render/Railway + Neon/Supabase; verify cookie/proxy and storage setup before deployment. No external deployment without permission.
```mermaid
flowchart LR
 A[Partner 1 browser] --> F[Next.js]
 B[Partner 2 browser] --> F
 F --> API[FastAPI]
 API --> S[Auth and domain services]
 S --> DB[(PostgreSQL)]
 S --> FS[Private evidence storage]
 DB --> N[Notification outbox]
```
Versioned /api/v1 modules: auth, users, partnerships, invitations, dashboard, trades, daily-pnl, capital, transactions, ledger, approvals, analytics, calendar, reports, notifications, attachments, audit, settings, reconciliation. Consistent errors, pagination, OpenAPI schemas. Financial logic in services, not routers. Repository: frontend/, backend/, docs/, tests/, scripts/, infrastructure/, .github/workflows/, docker-compose.yml, .env.example. Backups and tested restore documented.
