from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from tradesync.auth import get_current_user, get_db, require_partnership_member
from tradesync.models import (
    ApprovalRequest,
    CapitalTransaction,
    DailyPnL,
    LedgerAccount,
    LedgerEntry,
    LedgerTransaction,
    PartnerAllocation,
    Partnership,
    PartnershipAgreement,
    PartnershipMember,
    User,
)
from tradesync.services.financial import (
    get_member_balance,
    get_or_create_ledger_accounts,
    get_partnership_equity,
)

router = APIRouter(prefix="/api/v1/partnerships/{partnership_id}", tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard(
    partnership_id: UUID,
    preset: str = Query("all_time", description="today, week, month, year, all_time"),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    partnership = db.get(Partnership, partnership_id)
    equity = get_partnership_equity(partnership_id, db)

    # Opening agreement
    agreement = db.execute(
        select(PartnershipAgreement)
        .where(PartnershipAgreement.partnership_id == partnership_id)
        .order_by(PartnershipAgreement.created_at.desc())
    ).scalar_one_or_none()

    initial_capital = Decimal("0.00")
    if agreement:
        initial_capital = agreement.capital_a + agreement.capital_b

    # Members breakdown
    members = db.execute(
        select(PartnershipMember, User)
        .join(User, PartnershipMember.user_id == User.id)
        .where(PartnershipMember.partnership_id == partnership_id)
    ).all()

    partner_cards = []
    for m, u in members:
        bal = get_member_balance(partnership_id, u.id, db)

        # Sum of allocations
        allocations = db.execute(
            select(PartnerAllocation)
            .where(PartnerAllocation.partnership_id == partnership_id)
            .where(PartnerAllocation.member_id == u.id)
        ).scalars().all()

        net_alloc = sum((a.net_amount for a in allocations), Decimal("0.00"))
        gp_alloc = sum((a.gross_profit for a in allocations), Decimal("0.00"))
        gl_alloc = sum((a.gross_loss for a in allocations), Decimal("0.00"))
        ch_alloc = sum((a.charges for a in allocations), Decimal("0.00"))

        # Deposits & withdrawals
        caps = db.execute(
            select(CapitalTransaction)
            .where(CapitalTransaction.partnership_id == partnership_id)
            .where(CapitalTransaction.member_id == u.id)
            .where(CapitalTransaction.status == "approved")
        ).scalars().all()

        deposits = sum((c.amount for c in caps if c.kind == "DEPOSIT"), Decimal("0.00"))
        withdrawals = sum((c.amount for c in caps if c.kind == "WITHDRAWAL"), Decimal("0.00"))

        opening_cap = Decimal("0.00")
        if agreement:
            if agreement.member_a_id == u.id:
                opening_cap = agreement.capital_a
            elif agreement.member_b_id == u.id:
                opening_cap = agreement.capital_b

        partner_cards.append(
            {
                "user_id": u.id,
                "display_name": u.display_name,
                "email": u.email,
                "balance": f"{bal:.2f}",
                "opening_capital": f"{opening_cap:.2f}",
                "deposits": f"{deposits:.2f}",
                "total_contributions": f"{(opening_cap + deposits):.2f}",
                "withdrawals": f"{withdrawals:.2f}",
                "allocated_net_pnl": f"{net_alloc:.2f}",
                "allocated_gross_profit": f"{gp_alloc:.2f}",
                "allocated_gross_loss": f"{gl_alloc:.2f}",
                "allocated_charges": f"{ch_alloc:.2f}",
            }
        )

    # Approved trading metrics
    approved_dailies = db.execute(
        select(DailyPnL)
        .where(DailyPnL.partnership_id == partnership_id)
        .where(DailyPnL.status == "approved")
    ).scalars().all()

    total_gross_profit = sum((d.gross_profit for d in approved_dailies), Decimal("0.00"))
    total_gross_loss = sum((d.gross_loss for d in approved_dailies), Decimal("0.00"))
    total_charges = sum((d.charges for d in approved_dailies), Decimal("0.00"))
    total_net_pnl = sum((d.net_pnl for d in approved_dailies), Decimal("0.00"))

    # Total withdrawals
    all_withdrawals = db.execute(
        select(CapitalTransaction)
        .where(CapitalTransaction.partnership_id == partnership_id)
        .where(CapitalTransaction.kind == "WITHDRAWAL")
        .where(CapitalTransaction.status == "approved")
    ).scalars().all()
    total_withdrawals_sum = sum((w.amount for w in all_withdrawals), Decimal("0.00"))

    # Pending approvals count
    pending_count = len(
        db.execute(
            select(ApprovalRequest)
            .where(ApprovalRequest.partnership_id == partnership_id)
            .where(ApprovalRequest.status == "pending")
        ).scalars().all()
    )

    return {
        "partnership_name": partnership.name if partnership else "",
        "currency": partnership.currency if partnership else "INR",
        "timezone": partnership.timezone if partnership else "Asia/Kolkata",
        "initial_capital": f"{initial_capital:.2f}",
        "recorded_equity": f"{equity:.2f}",
        "net_pnl": f"{total_net_pnl:.2f}",
        "gross_profit": f"{total_gross_profit:.2f}",
        "gross_loss": f"{total_gross_loss:.2f}",
        "charges": f"{total_charges:.2f}",
        "withdrawals": f"{total_withdrawals_sum:.2f}",
        "pending_approvals_count": pending_count,
        "partner_balances": partner_cards,
    }
