import logging
from pathlib import Path
from typing import Literal

from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from fastapi import FastAPI, Response
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError

from tradesync.db import engine
from tradesync.routers import approvals, auth, capital, dashboard, ledger, partnerships, trades

logger = logging.getLogger(__name__)
app = FastAPI(title="TradeSync API", version="1.0.0")
app.include_router(auth.router)
app.include_router(partnerships.router)
app.include_router(trades.router)
app.include_router(capital.router)
app.include_router(approvals.router)
app.include_router(dashboard.router)
app.include_router(ledger.router)
schema_heads = set(ScriptDirectory(str(Path(__file__).resolve().parents[1] / "migrations"))
                   .get_heads())


class ServiceStatus(BaseModel):
    status: Literal["ok", "ready", "unavailable"]


@app.get("/healthz", response_model=ServiceStatus)
@app.get("/api/v1/health", response_model=ServiceStatus)
def liveness() -> ServiceStatus:
    return ServiceStatus(status="ok")


@app.get("/readyz", response_model=ServiceStatus, responses={503: {"model": ServiceStatus}})
@app.get(
    "/api/v1/ready", response_model=ServiceStatus, responses={503: {"model": ServiceStatus}}
)
def readiness(response: Response) -> ServiceStatus:
    try:
        with engine.connect() as connection:
            applied_heads = set(MigrationContext.configure(connection).get_current_heads())
        if applied_heads == schema_heads:
            return ServiceStatus(status="ready")
        logger.warning("Database migration revisions do not match application revisions")
    except SQLAlchemyError:
        logger.warning("Database unavailable during readiness probe")

    response.status_code = 503
    return ServiceStatus(status="unavailable")
