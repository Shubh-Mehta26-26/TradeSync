from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from tradesync.auth import get_current_user, get_db, require_partnership_member
from tradesync.models import (
    ApprovalRequest,
    CapitalTransaction,
    DailyPnL,
    PartnershipMember,
    User,
)
from tradesync.services.financial import (
    allocate_and_post_daily_pnl,
    post_capital_transaction,
)

router = APIRouter(prefix="/api/v1/partnerships/{partnership_id}/approvals", tags=["approvals"])


class RejectionRequest(BaseModel):
    reason: Optional[str] = None


@router.get("")
def list_pending_approvals(
    partnership_id: UUID,
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    approvals = db.execute(
        select(ApprovalRequest)
        .where(ApprovalRequest.partnership_id == partnership_id)
        .where(ApprovalRequest.status == "pending")
        .order_by(ApprovalRequest.created_at.desc())
    ).scalars().all()

    results = []
    for app in approvals:
        submitter = db.get(User, app.submitter_id)
        details = {}
        if app.source_type == "daily_pnl":
            daily = db.get(DailyPnL, app.source_id)
            if daily:
                details = {
                    "trading_date": daily.trading_date,
                    "gross_profit": f"{daily.gross_profit:.2f}",
                    "gross_loss": f"{daily.gross_loss:.2f}",
                    "charges": f"{daily.charges:.2f}",
                    "net_pnl": f"{daily.net_pnl:.2f}",
                    "source_mode": daily.source_mode,
                }
        elif app.source_type == "capital_transaction":
            cap = db.get(CapitalTransaction, app.source_id)
            if cap:
                details = {
                    "kind": cap.kind,
                    "amount": f"{cap.amount:.2f}",
                    "transaction_date": cap.transaction_date,
                    "member_id": cap.member_id,
                }

        results.append(
            {
                "id": app.id,
                "source_type": app.source_type,
                "source_id": app.source_id,
                "submitter_id": app.submitter_id,
                "submitter_name": submitter.display_name if submitter else "",
                "created_at": app.created_at,
                "status": app.status,
                "details": details,
            }
        )
    return results


@router.post("/{approval_id}/approve")
def approve_request(
    partnership_id: UUID,
    approval_id: UUID,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    # Lock the approval request
    approval = db.execute(
        select(ApprovalRequest)
        .where(ApprovalRequest.id == approval_id)
        .where(ApprovalRequest.partnership_id == partnership_id)
        .with_for_update()
    ).scalar_one_or_none()

    if not approval:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval request not found")

    if approval.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Approval request is already {approval.status}",
        )

    # STRICT RULE: NO SELF APPROVAL
    if approval.submitter_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Self-approval is forbidden. The other partner must approve.",
        )

    now = datetime.now(timezone.utc)
    approval.status = "approved"
    approval.reviewer_id = current_user.id
    approval.decision_time = now

    if approval.source_type == "daily_pnl":
        daily = db.execute(
            select(DailyPnL).where(DailyPnL.id == approval.source_id).with_for_update()
        ).scalar_one_or_none()
        if not daily:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Daily PnL record not found")

        daily.status = "approved"
        daily.approved_by_id = current_user.id
        daily.approved_at = now
        allocate_and_post_daily_pnl(daily, db)

    elif approval.source_type == "capital_transaction":
        cap = db.execute(
            select(CapitalTransaction).where(CapitalTransaction.id == approval.source_id).with_for_update()
        ).scalar_one_or_none()
        if not cap:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Capital transaction not found")

        cap.status = "approved"
        cap.approved_by_id = current_user.id
        cap.approved_at = now
        post_capital_transaction(cap, db)

    db.commit()
    return {"status": "ok", "message": "Request approved and posted to ledger"}


@router.post("/{approval_id}/reject")
def reject_request(
    partnership_id: UUID,
    approval_id: UUID,
    req: RejectionRequest,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    approval = db.execute(
        select(ApprovalRequest)
        .where(ApprovalRequest.id == approval_id)
        .where(ApprovalRequest.partnership_id == partnership_id)
        .with_for_update()
    ).scalar_one_or_none()

    if not approval:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval request not found")

    if approval.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Approval request is already {approval.status}",
        )

    # STRICT RULE: NO SELF REJECTION
    if approval.submitter_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot reject your own submission.",
        )

    now = datetime.now(timezone.utc)
    approval.status = "rejected"
    approval.reviewer_id = current_user.id
    approval.decision_time = now
    approval.rejection_reason = req.reason

    if approval.source_type == "daily_pnl":
        daily = db.get(DailyPnL, approval.source_id)
        if daily:
            daily.status = "rejected"
    elif approval.source_type == "capital_transaction":
        cap = db.get(CapitalTransaction, approval.source_id)
        if cap:
            cap.status = "rejected"

    db.commit()
    return {"status": "ok", "message": "Request rejected"}
