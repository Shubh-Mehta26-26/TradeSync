from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from tradesync.auth import get_current_user, get_db, require_partnership_member
from tradesync.models import (
    Partnership,
    PartnershipAgreement,
    PartnershipInvitation,
    PartnershipMember,
    User,
)
from tradesync.schemas import (
    InvitationAcceptRequest,
    InvitationCreateRequest,
    InvitationResponse,
    PartnershipAgreementResponse,
    PartnershipCreateRequest,
    PartnershipMemberResponse,
    PartnershipResponse,
)
from tradesync.security import generate_secure_token, hash_token

router = APIRouter(prefix="/api/v1/partnerships", tags=["partnerships"])
INVITATION_DURATION_HOURS = 48


def _serialize_agreement(agreement: Optional[PartnershipAgreement]) -> Optional[PartnershipAgreementResponse]:
    if not agreement:
        return None
    return PartnershipAgreementResponse(
        id=agreement.id,
        partnership_id=agreement.partnership_id,
        effective_date=agreement.effective_date,
        member_a_id=agreement.member_a_id,
        member_b_id=agreement.member_b_id,
        capital_a=f"{agreement.capital_a:.2f}",
        capital_b=f"{agreement.capital_b:.2f}",
        ratio_a=f"{agreement.ratio_a:.4f}",
        ratio_b=f"{agreement.ratio_b:.4f}",
        notes=agreement.notes,
        confirmed_by_a_at=agreement.confirmed_by_a_at,
        confirmed_by_b_at=agreement.confirmed_by_b_at,
        status=agreement.status,
        created_at=agreement.created_at,
    )


def _serialize_partnership(p: Partnership, db: Session) -> PartnershipResponse:
    members = (
        db.execute(
            select(PartnershipMember, User)
            .join(User, PartnershipMember.user_id == User.id)
            .where(PartnershipMember.partnership_id == p.id)
            .order_by(PartnershipMember.joined_at)
        )
        .all()
    )
    member_responses = [
        PartnershipMemberResponse(
            id=m.id,
            user_id=u.id,
            email=u.email,
            display_name=u.display_name,
            role=m.role,
            joined_at=m.joined_at,
        )
        for m, u in members
    ]

    agreement = db.execute(
        select(PartnershipAgreement)
        .where(PartnershipAgreement.partnership_id == p.id)
        .order_by(PartnershipAgreement.created_at.desc())
    ).scalar_one_or_none()

    return PartnershipResponse(
        id=p.id,
        name=p.name,
        currency=p.currency,
        timezone=p.timezone,
        start_date=p.start_date,
        created_at=p.created_at,
        members=member_responses,
        agreement=_serialize_agreement(agreement),
    )


@router.post("", response_model=PartnershipResponse, status_code=status.HTTP_201_CREATED)
def create_partnership(
    req: PartnershipCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PartnershipResponse:
    if req.ratio_a + req.ratio_b != Decimal("1.0000"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The sum of profit sharing ratios must be exactly 100% (1.0000)",
        )

    now = datetime.now(timezone.utc)
    partnership = Partnership(
        name=req.name.strip(),
        currency=req.currency.upper(),
        timezone=req.timezone,
        start_date=req.start_date,
        created_at=now,
    )
    db.add(partnership)
    db.flush()

    member = PartnershipMember(
        partnership_id=partnership.id,
        user_id=current_user.id,
        role="creator",
        joined_at=now,
    )
    db.add(member)

    agreement = PartnershipAgreement(
        partnership_id=partnership.id,
        effective_date=req.start_date,
        member_a_id=current_user.id,
        member_b_id=None,
        capital_a=req.capital_a,
        capital_b=req.capital_b,
        ratio_a=req.ratio_a,
        ratio_b=req.ratio_b,
        notes=req.notes,
        confirmed_by_a_at=now,
        confirmed_by_b_at=None,
        status="pending_confirmation",
        created_at=now,
    )
    db.add(agreement)
    db.commit()
    db.refresh(partnership)

    return _serialize_partnership(partnership, db)


@router.get("", response_model=list[PartnershipResponse])
def list_partnerships(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PartnershipResponse]:
    memberships = db.execute(
        select(PartnershipMember.partnership_id).where(PartnershipMember.user_id == current_user.id)
    ).scalars().all()
    if not memberships:
        return []

    partnerships = db.execute(
        select(Partnership).where(Partnership.id.in_(memberships)).order_by(Partnership.created_at.desc())
    ).scalars().all()

    return [_serialize_partnership(p, db) for p in partnerships]


@router.get("/{partnership_id}", response_model=PartnershipResponse)
def get_partnership(
    partnership_id: UUID,
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
) -> PartnershipResponse:
    partnership = db.get(Partnership, partnership_id)
    if not partnership:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Partnership not found")
    return _serialize_partnership(partnership, db)


@router.post("/{partnership_id}/invitations", response_model=InvitationResponse)
def create_invitation(
    partnership_id: UUID,
    req: InvitationCreateRequest,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
) -> InvitationResponse:
    member_count = db.execute(
        select(PartnershipMember).where(PartnershipMember.partnership_id == partnership_id)
    ).scalars().all()

    if len(member_count) >= 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Partnership is already full (maximum 2 partners)",
        )

    raw_token = generate_secure_token()
    token_h = hash_token(raw_token)
    now = datetime.now(timezone.utc)
    expires = now + timedelta(hours=INVITATION_DURATION_HOURS)

    invitation = PartnershipInvitation(
        partnership_id=partnership_id,
        inviter_id=current_user.id,
        email=req.email.lower(),
        token_hash=token_h,
        created_at=now,
        expires_at=expires,
    )
    db.add(invitation)
    db.commit()

    partnership = db.get(Partnership, partnership_id)
    return InvitationResponse(
        id=invitation.id,
        partnership_id=partnership_id,
        partnership_name=partnership.name if partnership else "",
        email=invitation.email,
        invitation_token=raw_token,
        expires_at=invitation.expires_at,
        created_at=invitation.created_at,
    )


@router.get("/invitations/validate")
def validate_invitation(token: str = Query(...), db: Session = Depends(get_db)):
    token_h = hash_token(token)
    invitation = db.execute(
        select(PartnershipInvitation).where(PartnershipInvitation.token_hash == token_h)
    ).scalar_one_or_none()

    now = datetime.now(timezone.utc)
    if not invitation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found")
    if invitation.used_at is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invitation already accepted")
    if invitation.expires_at <= now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invitation has expired")

    partnership = db.get(Partnership, invitation.partnership_id)
    inviter = db.get(User, invitation.inviter_id)

    return {
        "valid": True,
        "email": invitation.email,
        "partnership_name": partnership.name if partnership else "",
        "inviter_name": inviter.display_name if inviter else "",
        "currency": partnership.currency if partnership else "INR",
        "timezone": partnership.timezone if partnership else "Asia/Kolkata",
    }


@router.post("/invitations/accept")
def accept_invitation(
    req: InvitationAcceptRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    token_h = hash_token(req.token)
    invitation = db.execute(
        select(PartnershipInvitation).where(PartnershipInvitation.token_hash == token_h)
    ).scalar_one_or_none()

    now = datetime.now(timezone.utc)
    if not invitation or invitation.used_at is not None or invitation.expires_at <= now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired invitation")

    # Check existing membership
    existing_member = db.execute(
        select(PartnershipMember)
        .where(PartnershipMember.partnership_id == invitation.partnership_id)
        .where(PartnershipMember.user_id == current_user.id)
    ).scalar_one_or_none()
    if existing_member:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You are already a member of this partnership")

    # Lock and check capacity (max 2 members)
    members = db.execute(
        select(PartnershipMember)
        .where(PartnershipMember.partnership_id == invitation.partnership_id)
        .with_for_update()
    ).scalars().all()
    if len(members) >= 2:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Partnership already has 2 members")

    # Add member
    new_member = PartnershipMember(
        partnership_id=invitation.partnership_id,
        user_id=current_user.id,
        role="partner",
        joined_at=now,
    )
    db.add(new_member)

    # Link member_b to current agreement
    agreement = db.execute(
        select(PartnershipAgreement)
        .where(PartnershipAgreement.partnership_id == invitation.partnership_id)
        .order_by(PartnershipAgreement.created_at.desc())
    ).scalar_one_or_none()
    if agreement and agreement.member_b_id is None:
        agreement.member_b_id = current_user.id

    invitation.used_at = now
    db.commit()

    return {"status": "ok", "partnership_id": invitation.partnership_id}


@router.post("/{partnership_id}/agreement/confirm")
def confirm_agreement(
    partnership_id: UUID,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    agreement = db.execute(
        select(PartnershipAgreement)
        .where(PartnershipAgreement.partnership_id == partnership_id)
        .order_by(PartnershipAgreement.created_at.desc())
    ).scalar_one_or_none()

    if not agreement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No agreement found for partnership")

    now = datetime.now(timezone.utc)
    if agreement.member_a_id == current_user.id:
        agreement.confirmed_by_a_at = now
    elif agreement.member_b_id == current_user.id:
        agreement.confirmed_by_b_at = now
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You are not a designated partner on this agreement")

    # If both confirmed, activate
    if agreement.confirmed_by_a_at and agreement.confirmed_by_b_at:
        agreement.status = "active"
        from tradesync.services.financial import post_opening_balances_if_needed
        post_opening_balances_if_needed(partnership_id, agreement, db)

    db.commit()
    db.refresh(agreement)
    return {"status": "ok", "agreement_status": agreement.status}


class AgreementCapitalUpdateRequest(BaseModel):
    capital_a: Optional[Decimal] = None
    capital_b: Optional[Decimal] = None
    notes: Optional[str] = None


@router.patch("/{partnership_id}/agreement")
def update_agreement_capital(
    partnership_id: UUID,
    req: AgreementCapitalUpdateRequest,
    current_user: User = Depends(get_current_user),
    _member: PartnershipMember = Depends(require_partnership_member),
    db: Session = Depends(get_db),
):
    agreement = db.execute(
        select(PartnershipAgreement)
        .where(PartnershipAgreement.partnership_id == partnership_id)
        .order_by(PartnershipAgreement.created_at.desc())
    ).scalar_one_or_none()

    if not agreement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No agreement found")

    if req.capital_a is not None:
        if req.capital_a < 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Capital cannot be negative")
        agreement.capital_a = req.capital_a

    if req.capital_b is not None:
        if req.capital_b < 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Capital cannot be negative")
        agreement.capital_b = req.capital_b

    if req.notes is not None:
        agreement.notes = req.notes

    # If opening ledger transaction already exists, update the ledger entries to match
    from tradesync.models import LedgerTransaction, LedgerEntry
    from tradesync.services.financial import get_or_create_ledger_accounts

    opening_tx = db.execute(
        select(LedgerTransaction)
        .where(LedgerTransaction.partnership_id == partnership_id)
        .where(LedgerTransaction.source_type == "opening")
    ).scalar_one_or_none()

    if opening_tx and agreement.member_b_id:
        accounts = get_or_create_ledger_accounts(partnership_id, db)
        cash_acc = accounts["cash"]
        acc_a = accounts.get(f"equity_{agreement.member_a_id}")
        acc_b = accounts.get(f"equity_{agreement.member_b_id}")

        total_opening = agreement.capital_a + agreement.capital_b
        opening_tx.description = f"Opening capital contributions: ₹{agreement.capital_a} and ₹{agreement.capital_b}"

        # Update cash entry
        cash_entry = db.execute(
            select(LedgerEntry)
            .where(LedgerEntry.transaction_id == opening_tx.id)
            .where(LedgerEntry.account_id == cash_acc.id)
        ).scalar_one_or_none()
        if cash_entry:
            cash_entry.debit = total_opening

        # Update member A entry
        if acc_a:
            entry_a = db.execute(
                select(LedgerEntry)
                .where(LedgerEntry.transaction_id == opening_tx.id)
                .where(LedgerEntry.account_id == acc_a.id)
            ).scalar_one_or_none()
            if entry_a:
                entry_a.credit = agreement.capital_a

        # Update member B entry
        if acc_b:
            entry_b = db.execute(
                select(LedgerEntry)
                .where(LedgerEntry.transaction_id == opening_tx.id)
                .where(LedgerEntry.account_id == acc_b.id)
            ).scalar_one_or_none()
            if entry_b:
                entry_b.credit = agreement.capital_b

    db.commit()
    db.refresh(agreement)

    return {
        "status": "ok",
        "capital_a": f"{agreement.capital_a:.2f}",
        "capital_b": f"{agreement.capital_b:.2f}",
        "notes": agreement.notes,
    }
