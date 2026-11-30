from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from tradesync.auth import get_db, require_partnership_member
from tradesync.models import (
    LedgerAccount,
    LedgerEntry,
    LedgerTransaction,
    PartnerAllocation,
    PartnershipMember,
)

router = APIRouter(prefix="/api/v1/partnerships/{partnership_id}/ledger", tags=["ledger"])


@router.get("")
def get_ledger(
    partnership_id: UUID,
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    transactions = db.execute(
        select(LedgerTransaction)
        .where(LedgerTransaction.partnership_id == partnership_id)
        .order_by(LedgerTransaction.effective_date.asc(), LedgerTransaction.created_at.asc())
    ).scalars().all()

    accounts = {
        acc.id: acc
        for acc in db.execute(
            select(LedgerAccount).where(LedgerAccount.partnership_id == partnership_id)
        ).scalars().all()
    }

    result = []
    for tx in transactions:
        entries = db.execute(
            select(LedgerEntry).where(LedgerEntry.transaction_id == tx.id)
        ).scalars().all()

        allocations = db.execute(
            select(PartnerAllocation).where(PartnerAllocation.transaction_id == tx.id)
        ).scalars().all()

        result.append(
            {
                "id": tx.id,
                "effective_date": tx.effective_date,
                "source_type": tx.source_type,
                "description": tx.description,
                "reversal_of_id": tx.reversal_of_id,
                "created_at": tx.created_at,
                "entries": [
                    {
                        "id": e.id,
                        "account_name": accounts[e.account_id].name if e.account_id in accounts else "Account",
                        "account_type": accounts[e.account_id].account_type if e.account_id in accounts else "",
                        "debit": f"{e.debit:.2f}",
                        "credit": f"{e.credit:.2f}",
                    }
                    for e in entries
                ],
                "allocations": [
                    {
                        "member_id": a.member_id,
                        "gross_profit": f"{a.gross_profit:.2f}",
                        "gross_loss": f"{a.gross_loss:.2f}",
                        "charges": f"{a.charges:.2f}",
                        "net_amount": f"{a.net_amount:.2f}",
                        "ratio": f"{a.ratio:.4f}",
                    }
                    for a in allocations
                ],
            }
        )
    return result
