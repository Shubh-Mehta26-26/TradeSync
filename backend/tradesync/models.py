from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID, uuid4

from sqlalchemy import Date, DateTime, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from tradesync.db import Base


class User(Base):
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("email", name="uq_users_email"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    email: Mapped[str] = mapped_column(String(254), nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    sessions: Mapped[list["UserSession"]] = relationship("UserSession", back_populates="user", cascade="all, delete-orphan")
    memberships: Mapped[list["PartnershipMember"]] = relationship("PartnershipMember", back_populates="user", cascade="all, delete-orphan")


class UserSession(Base):
    __tablename__ = "user_sessions"
    __table_args__ = (UniqueConstraint("token_hash", name="uq_user_sessions_token_hash"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    user: Mapped["User"] = relationship("User", back_populates="sessions")


class Partnership(Base):
    __tablename__ = "partnerships"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    timezone: Mapped[str] = mapped_column(String(64), default="Asia/Kolkata", nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    members: Mapped[list["PartnershipMember"]] = relationship("PartnershipMember", back_populates="partnership", cascade="all, delete-orphan")
    invitations: Mapped[list["PartnershipInvitation"]] = relationship("PartnershipInvitation", back_populates="partnership", cascade="all, delete-orphan")
    agreements: Mapped[list["PartnershipAgreement"]] = relationship("PartnershipAgreement", back_populates="partnership", cascade="all, delete-orphan")


class PartnershipMember(Base):
    __tablename__ = "partnership_members"
    __table_args__ = (UniqueConstraint("partnership_id", "user_id", name="uq_partnership_members_pair"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    partnership_id: Mapped[UUID] = mapped_column(ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role: Mapped[str] = mapped_column(String(32), default="partner", nullable=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    partnership: Mapped["Partnership"] = relationship("Partnership", back_populates="members")
    user: Mapped["User"] = relationship("User", back_populates="memberships")


class PartnershipInvitation(Base):
    __tablename__ = "partnership_invitations"
    __table_args__ = (UniqueConstraint("token_hash", name="uq_partnership_invitations_token_hash"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    partnership_id: Mapped[UUID] = mapped_column(ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False, index=True)
    inviter_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    email: Mapped[str] = mapped_column(String(254), nullable=False)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    partnership: Mapped["Partnership"] = relationship("Partnership", back_populates="invitations")
    inviter: Mapped["User"] = relationship("User")


class PartnershipAgreement(Base):
    __tablename__ = "partnership_agreements"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    partnership_id: Mapped[UUID] = mapped_column(ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False, index=True)
    effective_date: Mapped[date] = mapped_column(Date, nullable=False)
    member_a_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    member_b_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("users.id"), nullable=True)
    capital_a: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("5000.00"), nullable=False)
    capital_b: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("5000.00"), nullable=False)
    ratio_a: Mapped[Decimal] = mapped_column(Numeric(6, 4), default=Decimal("0.5000"), nullable=False)
    ratio_b: Mapped[Decimal] = mapped_column(Numeric(6, 4), default=Decimal("0.5000"), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    confirmed_by_a_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    confirmed_by_b_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="pending_confirmation", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    partnership: Mapped["Partnership"] = relationship("Partnership", back_populates="agreements")
    member_a: Mapped["User"] = relationship("User", foreign_keys=[member_a_id])
    member_b: Mapped[Optional["User"]] = relationship("User", foreign_keys=[member_b_id])


class PasswordReset(Base):
    __tablename__ = "password_resets"
    __table_args__ = (UniqueConstraint("token_hash", name="uq_password_resets_token_hash"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    user: Mapped["User"] = relationship("User")


class DailyPnL(Base):
    __tablename__ = "daily_pnl"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    partnership_id: Mapped[UUID] = mapped_column(ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False, index=True)
    trading_date: Mapped[date] = mapped_column(Date, nullable=False)
    source_mode: Mapped[str] = mapped_column(String(16), nullable=False)  # "manual", "detailed"
    gross_profit: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("0.00"), nullable=False)
    gross_loss: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("0.00"), nullable=False)
    charges: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("0.00"), nullable=False)
    net_pnl: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("0.00"), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="draft", nullable=False, index=True)
    revision: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    submitted_by_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    approved_by_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("users.id"), nullable=True)
    approved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    trades: Mapped[list["Trade"]] = relationship("Trade", back_populates="daily_pnl", cascade="all, delete-orphan")
    charges_breakdown: Mapped[list["TradingCharge"]] = relationship("TradingCharge", back_populates="daily_pnl", cascade="all, delete-orphan")
    submitted_by: Mapped["User"] = relationship("User", foreign_keys=[submitted_by_id])
    approved_by: Mapped[Optional["User"]] = relationship("User", foreign_keys=[approved_by_id])


class Trade(Base):
    __tablename__ = "trades"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    daily_pnl_id: Mapped[UUID] = mapped_column(ForeignKey("daily_pnl.id", ondelete="CASCADE"), nullable=False, index=True)
    partnership_id: Mapped[UUID] = mapped_column(ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False)
    instrument: Mapped[str] = mapped_column(String(64), nullable=False)
    instrument_type: Mapped[str] = mapped_column(String(16), nullable=False)  # FUT, CE, PE
    strike_price: Mapped[Optional[Decimal]] = mapped_column(Numeric(20, 2), nullable=True)
    expiry_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    direction: Mapped[str] = mapped_column(String(8), nullable=False)  # LONG, SHORT
    entry_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    exit_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    entry_price: Mapped[Decimal] = mapped_column(Numeric(20, 4), nullable=False)
    exit_price: Mapped[Decimal] = mapped_column(Numeric(20, 4), nullable=False)
    lot_size: Mapped[int] = mapped_column(Integer, nullable=False)
    lots: Mapped[int] = mapped_column(Integer, nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    gross_pnl: Mapped[Decimal] = mapped_column(Numeric(20, 2), nullable=False)
    charges: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("0.00"), nullable=False)
    net_pnl: Mapped[Decimal] = mapped_column(Numeric(20, 2), nullable=False)
    strategy: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    daily_pnl: Mapped["DailyPnL"] = relationship("DailyPnL", back_populates="trades")


class TradingCharge(Base):
    __tablename__ = "trading_charges"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    daily_pnl_id: Mapped[UUID] = mapped_column(ForeignKey("daily_pnl.id", ondelete="CASCADE"), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(20, 2), nullable=False)

    daily_pnl: Mapped["DailyPnL"] = relationship("DailyPnL", back_populates="charges_breakdown")


class CapitalTransaction(Base):
    __tablename__ = "capital_transactions"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    partnership_id: Mapped[UUID] = mapped_column(ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False, index=True)
    member_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    kind: Mapped[str] = mapped_column(String(16), nullable=False)  # DEPOSIT, WITHDRAWAL
    amount: Mapped[Decimal] = mapped_column(Numeric(20, 2), nullable=False)
    transaction_date: Mapped[date] = mapped_column(Date, nullable=False)
    payment_method: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    reference: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="draft", nullable=False)  # draft, pending_approval, approved, rejected, reversed
    submitted_by_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    approved_by_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("users.id"), nullable=True)
    approved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    member: Mapped["User"] = relationship("User", foreign_keys=[member_id])
    submitted_by: Mapped["User"] = relationship("User", foreign_keys=[submitted_by_id])
    approved_by: Mapped[Optional["User"]] = relationship("User", foreign_keys=[approved_by_id])


class ApprovalRequest(Base):
    __tablename__ = "approval_requests"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    partnership_id: Mapped[UUID] = mapped_column(ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False, index=True)
    source_type: Mapped[str] = mapped_column(String(32), nullable=False)  # daily_pnl, capital_transaction, reversal
    source_id: Mapped[UUID] = mapped_column(nullable=False)
    submitter_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    reviewer_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("users.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="pending", nullable=False)  # pending, approved, rejected
    rejection_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    decision_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    submitter: Mapped["User"] = relationship("User", foreign_keys=[submitter_id])
    reviewer: Mapped[Optional["User"]] = relationship("User", foreign_keys=[reviewer_id])


class LedgerAccount(Base):
    __tablename__ = "ledger_accounts"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    partnership_id: Mapped[UUID] = mapped_column(ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False)
    member_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("users.id"), nullable=True)
    account_type: Mapped[str] = mapped_column(String(32), nullable=False)  # CASH_OR_BROKER, CAPITAL, PARTNER_EQUITY, PNL_CLEARING
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class LedgerTransaction(Base):
    __tablename__ = "ledger_transactions"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    partnership_id: Mapped[UUID] = mapped_column(ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False, index=True)
    source_type: Mapped[str] = mapped_column(String(32), nullable=False)  # opening, daily_pnl, capital_deposit, capital_withdrawal, reversal
    source_id: Mapped[UUID] = mapped_column(nullable=False)
    effective_date: Mapped[date] = mapped_column(Date, nullable=False)
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    reversal_of_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("ledger_transactions.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    entries: Mapped[list["LedgerEntry"]] = relationship("LedgerEntry", back_populates="transaction", cascade="all, delete-orphan")
    allocations: Mapped[list["PartnerAllocation"]] = relationship("PartnerAllocation", back_populates="transaction", cascade="all, delete-orphan")


class LedgerEntry(Base):
    __tablename__ = "ledger_entries"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    transaction_id: Mapped[UUID] = mapped_column(ForeignKey("ledger_transactions.id", ondelete="CASCADE"), nullable=False, index=True)
    account_id: Mapped[UUID] = mapped_column(ForeignKey("ledger_accounts.id"), nullable=False, index=True)
    debit: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("0.00"), nullable=False)
    credit: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("0.00"), nullable=False)

    transaction: Mapped["LedgerTransaction"] = relationship("LedgerTransaction", back_populates="entries")
    account: Mapped["LedgerAccount"] = relationship("LedgerAccount")


class PartnerAllocation(Base):
    __tablename__ = "partner_allocations"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    transaction_id: Mapped[UUID] = mapped_column(ForeignKey("ledger_transactions.id", ondelete="CASCADE"), nullable=False)
    partnership_id: Mapped[UUID] = mapped_column(ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False, index=True)
    member_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    gross_profit: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("0.00"), nullable=False)
    gross_loss: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("0.00"), nullable=False)
    charges: Mapped[Decimal] = mapped_column(Numeric(20, 2), default=Decimal("0.00"), nullable=False)
    net_amount: Mapped[Decimal] = mapped_column(Numeric(20, 2), nullable=False)
    ratio: Mapped[Decimal] = mapped_column(Numeric(6, 4), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    transaction: Mapped["LedgerTransaction"] = relationship("LedgerTransaction", back_populates="allocations")
    member: Mapped["User"] = relationship("User")
