from datetime import datetime, timezone
from typing import Generator, Optional
from uuid import UUID

from fastapi import Cookie, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from tradesync.db import SessionLocal
from tradesync.models import PartnershipMember, User, UserSession
from tradesync.security import hash_token


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(
    authorization: Optional[str] = Header(None),
    tradesync_session: Optional[str] = Cookie(None),
    db: Session = Depends(get_db),
) -> User:
    token: Optional[str] = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:].strip()
    elif tradesync_session:
        token = tradesync_session

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    t_hash = hash_token(token)
    stmt = (
        select(UserSession)
        .where(UserSession.token_hash == t_hash)
        .where(UserSession.revoked_at.is_(None))
    )
    session_obj = db.execute(stmt).scalar_one_or_none()

    if not session_obj:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked session",
            headers={"WWW-Authenticate": "Bearer"},
        )

    now = datetime.now(timezone.utc)
    if session_obj.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.get(User, session_obj.user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


def require_partnership_member(
    partnership_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PartnershipMember:
    stmt = (
        select(PartnershipMember)
        .where(PartnershipMember.partnership_id == partnership_id)
        .where(PartnershipMember.user_id == current_user.id)
    )
    member = db.execute(stmt).scalar_one_or_none()
    if not member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this partnership",
        )
    return member
