from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from tradesync.auth import get_current_user, get_db, require_partnership_member
from tradesync.models import (
    ApprovalRequest,
    DailyPnL,
    PartnershipMember,
    Trade,
    TradingCharge,
    User,
)
from tradesync.services.financial import calculate_trade_gross_and_net

router = APIRouter(prefix="/api/v1/partnerships/{partnership_id}", tags=["trades"])


class QuickDailyPnLRequest(BaseModel):
    trading_date: date
    gross_profit: Decimal = Field(default=Decimal("0.00"), ge=0)
    gross_loss: Decimal = Field(default=Decimal("0.00"), ge=0)
    charges: Decimal = Field(default=Decimal("0.00"), ge=0)
    itemized_charges: Optional[dict[str, Decimal]] = None
    notes: Optional[str] = None
    submit_for_approval: bool = True


class DetailedTradeItem(BaseModel):
    instrument: str
    instrument_type: str  # FUT, CE, PE
    strike_price: Optional[Decimal] = None
    expiry_date: Optional[date] = None
    direction: str  # LONG, SHORT
    entry_timestamp: datetime
    exit_timestamp: datetime
    entry_price: Decimal = Field(gt=0)
    exit_price: Decimal = Field(gt=0)
    lot_size: int = Field(gt=0)
    lots: int = Field(gt=0)
    charges: Decimal = Field(default=Decimal("0.00"), ge=0)
    strategy: Optional[str] = None
    notes: Optional[str] = None


class BatchDetailedTradesRequest(BaseModel):
    trading_date: date
    trades: list[DetailedTradeItem]
    notes: Optional[str] = None
    submit_for_approval: bool = True


@router.post("/daily-pnl/quick", status_code=status.HTTP_201_CREATED)
def submit_quick_daily_pnl(
    partnership_id: UUID,
    req: QuickDailyPnLRequest,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    # Enforce source exclusivity: check if detailed trades exist for this date
    existing_detailed = db.execute(
        select(DailyPnL)
        .where(DailyPnL.partnership_id == partnership_id)
        .where(DailyPnL.trading_date == req.trading_date)
        .where(DailyPnL.source_mode == "detailed")
        .where(DailyPnL.status.in_(["pending_approval", "approved"]))
    ).scalar_one_or_none()
    if existing_detailed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Detailed trades already exist for {req.trading_date}. Cannot submit manual summary.",
        )

    net_pnl = req.gross_profit - req.gross_loss - req.charges
    now = datetime.now(timezone.utc)
    entry_status = "pending_approval" if req.submit_for_approval else "draft"

    daily = DailyPnL(
        partnership_id=partnership_id,
        trading_date=req.trading_date,
        source_mode="manual",
        gross_profit=req.gross_profit,
        gross_loss=req.gross_loss,
        charges=req.charges,
        net_pnl=net_pnl,
        status=entry_status,
        notes=req.notes,
        submitted_by_id=current_user.id,
        created_at=now,
    )
    db.add(daily)
    db.flush()

    if req.itemized_charges:
        for cat, amt in req.itemized_charges.items():
            if amt > 0:
                db.add(TradingCharge(daily_pnl_id=daily.id, category=cat, amount=amt))

    if req.submit_for_approval:
        approval = ApprovalRequest(
            partnership_id=partnership_id,
            source_type="daily_pnl",
            source_id=daily.id,
            submitter_id=current_user.id,
            status="pending",
            created_at=now,
        )
        db.add(approval)

    db.commit()
    db.refresh(daily)
    return {
        "id": daily.id,
        "trading_date": daily.trading_date,
        "source_mode": daily.source_mode,
        "gross_profit": f"{daily.gross_profit:.2f}",
        "gross_loss": f"{daily.gross_loss:.2f}",
        "charges": f"{daily.charges:.2f}",
        "net_pnl": f"{daily.net_pnl:.2f}",
        "status": daily.status,
    }


@router.post("/trades/batch", status_code=status.HTTP_201_CREATED)
def submit_detailed_trades(
    partnership_id: UUID,
    req: BatchDetailedTradesRequest,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    # Enforce source exclusivity: check if manual daily summary exists for this date
    existing_manual = db.execute(
        select(DailyPnL)
        .where(DailyPnL.partnership_id == partnership_id)
        .where(DailyPnL.trading_date == req.trading_date)
        .where(DailyPnL.source_mode == "manual")
        .where(DailyPnL.status.in_(["pending_approval", "approved"]))
    ).scalar_one_or_none()
    if existing_manual:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Manual daily summary already exists for {req.trading_date}. Cannot record detailed trades.",
        )

    if not req.trades:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="At least one trade is required")

    total_gross_profit = Decimal("0.00")
    total_gross_loss = Decimal("0.00")
    total_charges = Decimal("0.00")
    trade_models = []

    now = datetime.now(timezone.utc)
    entry_status = "pending_approval" if req.submit_for_approval else "draft"

    daily = DailyPnL(
        partnership_id=partnership_id,
        trading_date=req.trading_date,
        source_mode="detailed",
        status=entry_status,
        notes=req.notes,
        submitted_by_id=current_user.id,
        created_at=now,
    )
    db.add(daily)
    db.flush()

    for item in req.trades:
        qty = item.lot_size * item.lots
        gross, net = calculate_trade_gross_and_net(
            direction=item.direction,
            entry_price=item.entry_price,
            exit_price=item.exit_price,
            quantity=qty,
            charges=item.charges,
        )

        if gross >= 0:
            total_gross_profit += gross
        else:
            total_gross_loss += abs(gross)
        total_charges += item.charges

        trade = Trade(
            daily_pnl_id=daily.id,
            partnership_id=partnership_id,
            instrument=item.instrument,
            instrument_type=item.instrument_type,
            strike_price=item.strike_price,
            expiry_date=item.expiry_date,
            direction=item.direction.upper(),
            entry_timestamp=item.entry_timestamp,
            exit_timestamp=item.exit_timestamp,
            entry_price=item.entry_price,
            exit_price=item.exit_price,
            lot_size=item.lot_size,
            lots=item.lots,
            quantity=qty,
            gross_pnl=gross,
            charges=item.charges,
            net_pnl=net,
            strategy=item.strategy,
            notes=item.notes,
            created_at=now,
        )
        trade_models.append(trade)
        db.add(trade)

    daily.gross_profit = total_gross_profit
    daily.gross_loss = total_gross_loss
    daily.charges = total_charges
    daily.net_pnl = total_gross_profit - total_gross_loss - total_charges

    if req.submit_for_approval:
        approval = ApprovalRequest(
            partnership_id=partnership_id,
            source_type="daily_pnl",
            source_id=daily.id,
            submitter_id=current_user.id,
            status="pending",
            created_at=now,
        )
        db.add(approval)

    db.commit()
    db.refresh(daily)
    return {
        "id": daily.id,
        "trading_date": daily.trading_date,
        "source_mode": daily.source_mode,
        "gross_profit": f"{daily.gross_profit:.2f}",
        "gross_loss": f"{daily.gross_loss:.2f}",
        "charges": f"{daily.charges:.2f}",
        "net_pnl": f"{daily.net_pnl:.2f}",
        "trades_count": len(trade_models),
        "status": daily.status,
    }


@router.get("/daily-pnl")
def list_daily_pnl(
    partnership_id: UUID,
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    query = select(DailyPnL).where(DailyPnL.partnership_id == partnership_id)
    if start_date:
        query = query.where(DailyPnL.trading_date >= start_date)
    if end_date:
        query = query.where(DailyPnL.trading_date <= end_date)
    query = query.order_by(DailyPnL.trading_date.desc())
    records = db.execute(query).scalars().all()

    return [
        {
            "id": r.id,
            "trading_date": r.trading_date,
            "source_mode": r.source_mode,
            "gross_profit": f"{r.gross_profit:.2f}",
            "gross_loss": f"{r.gross_loss:.2f}",
            "charges": f"{r.charges:.2f}",
            "net_pnl": f"{r.net_pnl:.2f}",
            "status": r.status,
            "revision": r.revision,
            "submitted_by_id": r.submitted_by_id,
            "approved_by_id": r.approved_by_id,
            "created_at": r.created_at,
        }
        for r in records
    ]


class DailyPnLUpdateRequest(BaseModel):
    gross_profit: Decimal = Field(default=Decimal("0.00"), ge=0)
    gross_loss: Decimal = Field(default=Decimal("0.00"), ge=0)
    charges: Decimal = Field(default=Decimal("0.00"), ge=0)
    notes: Optional[str] = None


@router.put("/daily-pnl/{daily_id}")
def update_daily_pnl(
    partnership_id: UUID,
    daily_id: UUID,
    req: DailyPnLUpdateRequest,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    daily = db.execute(
        select(DailyPnL)
        .where(DailyPnL.id == daily_id)
        .where(DailyPnL.partnership_id == partnership_id)
    ).scalar_one_or_none()

    if not daily:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Daily PnL not found")

    if daily.status not in ["draft", "pending_approval"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only draft or pending records can be edited. Approved records are immutable.",
        )

    if daily.submitted_by_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the submitter can edit this record.",
        )

    daily.gross_profit = req.gross_profit
    daily.gross_loss = req.gross_loss
    daily.charges = req.charges
    daily.net_pnl = req.gross_profit - req.gross_loss - req.charges
    if req.notes is not None:
        daily.notes = req.notes

    db.commit()
    db.refresh(daily)

    return {
        "id": daily.id,
        "trading_date": daily.trading_date,
        "source_mode": daily.source_mode,
        "gross_profit": f"{daily.gross_profit:.2f}",
        "gross_loss": f"{daily.gross_loss:.2f}",
        "charges": f"{daily.charges:.2f}",
        "net_pnl": f"{daily.net_pnl:.2f}",
        "status": daily.status,
    }


@router.delete("/daily-pnl/{daily_id}")
def delete_daily_pnl(
    partnership_id: UUID,
    daily_id: UUID,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    daily = db.execute(
        select(DailyPnL)
        .where(DailyPnL.id == daily_id)
        .where(DailyPnL.partnership_id == partnership_id)
    ).scalar_one_or_none()

    if not daily:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Daily PnL not found")

    if daily.status not in ["draft", "pending_approval"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only draft or pending records can be deleted.",
        )

    if daily.submitted_by_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the submitter can delete this record.",
        )

    approvals = db.execute(
        select(ApprovalRequest).where(ApprovalRequest.source_id == daily_id)
    ).scalars().all()
    for app in approvals:
        db.delete(app)

    db.delete(daily)
    db.commit()

    return {"status": "ok", "message": "Record deleted successfully"}
