import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from alembic import command
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError

from tradesync.db import engine
from tradesync.routers import approvals, auth, capital, dashboard, ledger, partnerships, trades

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Auto-apply database migrations on startup when connected to a database
    try:
        backend_dir = Path(__file__).resolve().parents[1]
        alembic_ini = backend_dir / "alembic.ini"
        if alembic_ini.is_file():
            cfg = Config(str(alembic_ini))
            cfg.set_main_option("script_location", str(backend_dir / "migrations"))
            command.upgrade(cfg, "head")
            logger.info("Database migrations applied successfully")
    except Exception as e:
        logger.warning("Startup migration check skipped or failed: %s", e)
    yield


app = FastAPI(title="TradeSync API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(partnerships.router)
app.include_router(trades.router)
app.include_router(capital.router)
app.include_router(approvals.router)
app.include_router(dashboard.router)
app.include_router(ledger.router)

schema_heads: set[str] = set()
try:
    migrations_path = Path(__file__).resolve().parents[1] / "migrations"
    if migrations_path.is_dir():
        schema_heads = set(ScriptDirectory(str(migrations_path)).get_heads())
except Exception as exc:
    logger.warning("Could not read schema heads: %s", exc)


class ServiceStatus(BaseModel):
    status: Literal["ok", "ready", "unavailable"]


@app.get("/")
def root():
    return {"status": "ok", "service": "TradeSync API", "version": "1.0.0"}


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
