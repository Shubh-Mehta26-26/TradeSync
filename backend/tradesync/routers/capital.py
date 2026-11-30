from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from tradesync.auth import get_current_user, get_db, require_partnership_member
from tradesync.models import (
    ApprovalRequest,
    CapitalTransaction,
    PartnershipMember,
    User,
)
from tradesync.services.financial import get_member_balance

router = APIRouter(prefix="/api/v1/partnerships/{partnership_id}/capital", tags=["capital"])


class CapitalTransactionRequest(BaseModel):
    member_id: UUID
    kind: str = Field(description="DEPOSIT or WITHDRAWAL")
    amount: Decimal = Field(gt=0)
    transaction_date: date
    payment_method: Optional[str] = None
    reference: Optional[str] = None
    notes: Optional[str] = None
    submit_for_approval: bool = True


@router.post("", status_code=status.HTTP_201_CREATED)
def submit_capital_transaction(
    partnership_id: UUID,
    req: CapitalTransactionRequest,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    kind_upper = req.kind.upper()
    if kind_upper not in ["DEPOSIT", "WITHDRAWAL"]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Kind must be DEPOSIT or WITHDRAWAL")

    # Verify target member belongs to partnership
    target_member = db.execute(
        select(PartnershipMember)
        .where(PartnershipMember.partnership_id == partnership_id)
        .where(PartnershipMember.user_id == req.member_id)
    ).scalar_one_or_none()
    if not target_member:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Target member is not in this partnership")

    # If withdrawal, check available balance
    if kind_upper == "WITHDRAWAL":
        current_bal = get_member_balance(partnership_id, req.member_id, db)
        if current_bal < req.amount:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Withdrawal amount ₹{req.amount} exceeds available balance ₹{current_bal}",
            )

    now = datetime.now(timezone.utc)
    entry_status = "pending_approval" if req.submit_for_approval else "draft"

    cap = CapitalTransaction(
        partnership_id=partnership_id,
        member_id=req.member_id,
        kind=kind_upper,
        amount=req.amount,
        transaction_date=req.transaction_date,
        payment_method=req.payment_method,
        reference=req.reference,
        notes=req.notes,
        status=entry_status,
        submitted_by_id=current_user.id,
        created_at=now,
    )
    db.add(cap)
    db.flush()

    if req.submit_for_approval:
        approval = ApprovalRequest(
            partnership_id=partnership_id,
            source_type="capital_transaction",
            source_id=cap.id,
            submitter_id=current_user.id,
            status="pending",
            created_at=now,
        )
        db.add(approval)

    db.commit()
    db.refresh(cap)

    return {
        "id": cap.id,
        "member_id": cap.member_id,
        "kind": cap.kind,
        "amount": f"{cap.amount:.2f}",
        "transaction_date": cap.transaction_date,
        "status": cap.status,
    }


@router.get("")
def list_capital_transactions(
    partnership_id: UUID,
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    transactions = db.execute(
        select(CapitalTransaction)
        .where(CapitalTransaction.partnership_id == partnership_id)
        .order_by(CapitalTransaction.transaction_date.desc(), CapitalTransaction.created_at.desc())
    ).scalars().all()

    return [
        {
            "id": t.id,
            "member_id": t.member_id,
            "kind": t.kind,
            "amount": f"{t.amount:.2f}",
            "transaction_date": t.transaction_date,
            "payment_method": t.payment_method,
            "reference": t.reference,
            "notes": t.notes,
            "status": t.status,
            "submitted_by_id": t.submitted_by_id,
            "approved_by_id": t.approved_by_id,
            "approved_at": t.approved_at,
            "created_at": t.created_at,
        }
        for t in transactions
    ]


class CapitalTransactionUpdateRequest(BaseModel):
    amount: Decimal = Field(gt=0)
    kind: Optional[str] = None
    transaction_date: Optional[date] = None
    notes: Optional[str] = None


@router.put("/{transaction_id}")
def update_capital_transaction(
    partnership_id: UUID,
    transaction_id: UUID,
    req: CapitalTransactionUpdateRequest,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    cap = db.execute(
        select(CapitalTransaction)
        .where(CapitalTransaction.id == transaction_id)
        .where(CapitalTransaction.partnership_id == partnership_id)
    ).scalar_one_or_none()

    if not cap:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found")

    if cap.status not in ["draft", "pending_approval"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only draft or pending transactions can be edited. Approved transactions are immutable.",
        )

    if cap.submitted_by_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the submitter can edit this transaction.",
        )

    target_kind = req.kind.upper() if req.kind else cap.kind
    if target_kind == "WITHDRAWAL":
        current_bal = get_member_balance(partnership_id, cap.member_id, db)
        if current_bal < req.amount:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Withdrawal amount ₹{req.amount} exceeds available balance ₹{current_bal}",
            )

    cap.amount = req.amount
    cap.kind = target_kind
    if req.transaction_date:
        cap.transaction_date = req.transaction_date
    if req.notes is not None:
        cap.notes = req.notes

    db.commit()
    db.refresh(cap)

    return {
        "id": cap.id,
        "member_id": cap.member_id,
        "kind": cap.kind,
        "amount": f"{cap.amount:.2f}",
        "transaction_date": cap.transaction_date,
        "notes": cap.notes,
        "status": cap.status,
    }


@router.delete("/{transaction_id}")
def cancel_capital_transaction(
    partnership_id: UUID,
    transaction_id: UUID,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    cap = db.execute(
        select(CapitalTransaction)
        .where(CapitalTransaction.id == transaction_id)
        .where(CapitalTransaction.partnership_id == partnership_id)
    ).scalar_one_or_none()

    if not cap:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found")

    if cap.status not in ["draft", "pending_approval"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only draft or pending transactions can be cancelled. Approved transactions must be reversed.",
        )

    if cap.submitted_by_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the submitter can cancel this transaction.",
        )

    # Delete linked approval requests
    approvals = db.execute(
        select(ApprovalRequest)
        .where(ApprovalRequest.source_id == transaction_id)
    ).scalars().all()
    for app in approvals:
        db.delete(app)

    db.delete(cap)
    db.commit()

    return {"status": "ok", "message": "Transaction cancelled successfully"}
