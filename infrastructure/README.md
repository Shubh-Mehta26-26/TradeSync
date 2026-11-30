# Local infrastructure

Run Compose from the project root. Only the Next.js service is published, on loopback. Next.js rewrites versioned API calls to the internal FastAPI origin. Configure the frontend build argument and runtime environment together when changing the internal origin.

PostgreSQL data and private evidence have separate named volumes. Backend startup applies Alembic revisions before serving traffic. Liveness is independent of PostgreSQL and API readiness verifies that the configured PostgreSQL database has the same migration heads as the application.

The configuration is for local use. Keep the named volumes when stopping the stack. The storage volumes must be included in the release backup and restore procedure.
