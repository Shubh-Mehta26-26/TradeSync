# TradeSync

TradeSync is a private futures and options record book for two partners. The onboarding defaults are ₹10,000 total, ₹5,000 each, equal P&L sharing, INR and Asia/Kolkata. Both partners confirm these terms during onboarding. No broker connection or paid AI service is required.

## Run locally

Install Docker with Compose, then run from the project root:

    docker compose up --build --wait

Open http://127.0.0.1:3000. The Phase 1 page shows the readiness of the actual API and database. The same-origin endpoints are /api/v1/health and /api/v1/ready. Configure local overrides using .env.example as a template. If you change FRONTEND_PORT, also set TRADESYNC_ORIGIN to the matching URL for the smoke test.

    docker compose exec -T backend alembic check
    node --test tests/smoke.mjs
    docker compose down

The frontend requires Node.js 22. The backend container and CI use Python 3.12. See [infrastructure](infrastructure/README.md), the [implementation plan](PROJECT_PLAN.md), [implementation status](IMPLEMENTATION_STATUS.md), and the source specifications in [docs](docs/).
