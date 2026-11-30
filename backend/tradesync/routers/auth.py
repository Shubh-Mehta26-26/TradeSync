from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from tradesync.auth import get_current_user, get_db
from tradesync.models import PasswordReset, User, UserSession
from tradesync.schemas import (
    AuthResponse,
    ForgotPasswordRequest,
    PasswordChangeRequest,
    ProfileUpdateRequest,
    ResetPasswordRequest,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)
from tradesync.security import (
    generate_csrf_token,
    generate_secure_token,
    hash_password,
    hash_token,
    verify_password,
)

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])
SESSION_DURATION_DAYS = 7


def _create_session(user_id: UUID, db: Session, response: Response) -> tuple[str, str]:
    raw_token = generate_secure_token()
    csrf_token = generate_csrf_token()
    token_h = hash_token(raw_token)
    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=SESSION_DURATION_DAYS)

    session_record = UserSession(
        user_id=user_id,
        token_hash=token_h,
        created_at=now,
        expires_at=expires,
    )
    db.add(session_record)
    db.commit()

    response.set_cookie(
        key="tradesync_session",
        value=raw_token,
        httponly=True,
        samesite="lax",
        secure=False,  # Set to True in HTTPS production
        max_age=SESSION_DURATION_DAYS * 86400,
        path="/",
    )
    return raw_token, csrf_token


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(req: UserRegisterRequest, response: Response, db: Session = Depends(get_db)) -> AuthResponse:
    existing = db.execute(select(User).where(User.email == req.email.lower())).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    user = User(
        email=req.email.lower(),
        password_hash=hash_password(req.password),
        display_name=req.display_name.strip(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    session_token, csrf_token = _create_session(user.id, db, response)
    return AuthResponse(
        user=UserResponse.model_validate(user),
        session_token=session_token,
        csrf_token=csrf_token,
    )


@router.post("/login", response_model=AuthResponse)
def login(req: UserLoginRequest, response: Response, db: Session = Depends(get_db)) -> AuthResponse:
    user = db.execute(select(User).where(User.email == req.email.lower())).scalar_one_or_none()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    session_token, csrf_token = _create_session(user.id, db, response)
    return AuthResponse(
        user=UserResponse.model_validate(user),
        session_token=session_token,
        csrf_token=csrf_token,
    )


@router.post("/logout")
def logout(
    response: Response,
    authorization: Optional[str] = Header(None),
    tradesync_session: Optional[str] = Cookie(None),
    db: Session = Depends(get_db),
):
    token: Optional[str] = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:].strip()
    elif tradesync_session:
        token = tradesync_session

    if token:
        token_h = hash_token(token)
        session_record = db.execute(select(UserSession).where(UserSession.token_hash == token_h)).scalar_one_or_none()
        if session_record:
            session_record.revoked_at = datetime.now(timezone.utc)
            db.commit()

    response.delete_cookie(key="tradesync_session", path="/")
    return {"status": "ok"}


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.patch("/profile", response_model=UserResponse)
def update_profile(
    req: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    current_user.display_name = req.display_name.strip()
    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.post("/change-password")
def change_password(
    req: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(req.old_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")

    current_user.password_hash = hash_password(req.new_password)
    db.commit()
    return {"status": "ok", "message": "Password updated successfully"}


@router.post("/forgot-password")
def forgot_password(req: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.execute(select(User).where(User.email == req.email.lower())).scalar_one_or_none()
    if not user:
        # Avoid leaking whether email exists
        return {"status": "ok", "message": "If this email is registered, a reset token was created."}

    raw_token = generate_secure_token()
    token_h = hash_token(raw_token)
    now = datetime.now(timezone.utc)
    reset_entry = PasswordReset(
        user_id=user.id,
        token_hash=token_h,
        created_at=now,
        expires_at=now + timedelta(hours=1),
    )
    db.add(reset_entry)
    db.commit()
    # Returned for local testing catcher
    return {
        "status": "ok",
        "message": "If this email is registered, a reset token was created.",
        "reset_token": raw_token,
    }


@router.post("/reset-password")
def reset_password(req: ResetPasswordRequest, db: Session = Depends(get_db)):
    token_h = hash_token(req.token)
    reset_entry = db.execute(select(PasswordReset).where(PasswordReset.token_hash == token_h)).scalar_one_or_none()
    now = datetime.now(timezone.utc)

    if not reset_entry or reset_entry.used_at is not None or reset_entry.expires_at <= now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token")

    user = db.get(User, reset_entry.user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.password_hash = hash_password(req.new_password)
    reset_entry.used_at = now

    # Revoke all current sessions for this user
    user_sessions = db.execute(
        select(UserSession).where(UserSession.user_id == user.id).where(UserSession.revoked_at.is_(None))
    ).scalars().all()
    for s in user_sessions:
        s.revoked_at = now

    db.commit()
    return {"status": "ok", "message": "Password reset successfully"}
