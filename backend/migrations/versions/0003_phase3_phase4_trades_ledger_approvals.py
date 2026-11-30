"""Create tables for daily PnL, trades, charges, capital transactions, approvals, ledger accounts, transactions, entries, and allocations."""

import sqlalchemy as sa
from alembic import op

revision = "0003_trades_ledger_approvals"
down_revision = "0002_phase2_auth_onboarding"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "daily_pnl",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("partnership_id", sa.Uuid(), sa.ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False),
        sa.Column("trading_date", sa.Date(), nullable=False),
        sa.Column("source_mode", sa.String(16), nullable=False),  # "manual", "detailed"
        sa.Column("gross_profit", sa.Numeric(20, 2), nullable=False, server_default="0.00"),
        sa.Column("gross_loss", sa.Numeric(20, 2), nullable=False, server_default="0.00"),
        sa.Column("charges", sa.Numeric(20, 2), nullable=False, server_default="0.00"),
        sa.Column("net_pnl", sa.Numeric(20, 2), nullable=False, server_default="0.00"),
        sa.Column("status", sa.String(32), nullable=False, server_default="draft"),  # draft, pending_approval, approved, rejected, reversed
        sa.Column("revision", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("submitted_by_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("approved_by_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_daily_pnl_part_date_rev", "daily_pnl", ["partnership_id", "trading_date", "revision"])
    op.create_index("ix_daily_pnl_status", "daily_pnl", ["status"])

    op.create_table(
        "trades",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("daily_pnl_id", sa.Uuid(), sa.ForeignKey("daily_pnl.id", ondelete="CASCADE"), nullable=False),
        sa.Column("partnership_id", sa.Uuid(), sa.ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False),
        sa.Column("instrument", sa.String(64), nullable=False),
        sa.Column("instrument_type", sa.String(16), nullable=False),  # FUT, CE, PE
        sa.Column("strike_price", sa.Numeric(20, 2), nullable=True),
        sa.Column("expiry_date", sa.Date(), nullable=True),
        sa.Column("direction", sa.String(8), nullable=False),  # LONG, SHORT
        sa.Column("entry_timestamp", sa.DateTime(timezone=True), nullable=False),
        sa.Column("exit_timestamp", sa.DateTime(timezone=True), nullable=False),
        sa.Column("entry_price", sa.Numeric(20, 4), nullable=False),
        sa.Column("exit_price", sa.Numeric(20, 4), nullable=False),
        sa.Column("lot_size", sa.Integer(), nullable=False),
        sa.Column("lots", sa.Integer(), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("gross_pnl", sa.Numeric(20, 2), nullable=False),
        sa.Column("charges", sa.Numeric(20, 2), nullable=False, server_default="0.00"),
        sa.Column("net_pnl", sa.Numeric(20, 2), nullable=False),
        sa.Column("strategy", sa.String(64), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_trades_daily_pnl_id", "trades", ["daily_pnl_id"])

    op.create_table(
        "trading_charges",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("daily_pnl_id", sa.Uuid(), sa.ForeignKey("daily_pnl.id", ondelete="CASCADE"), nullable=False),
        sa.Column("category", sa.String(64), nullable=False),
        sa.Column("amount", sa.Numeric(20, 2), nullable=False),
    )

    op.create_table(
        "capital_transactions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("partnership_id", sa.Uuid(), sa.ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False),
        sa.Column("member_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("kind", sa.String(16), nullable=False),  # DEPOSIT, WITHDRAWAL
        sa.Column("amount", sa.Numeric(20, 2), nullable=False),
        sa.Column("transaction_date", sa.Date(), nullable=False),
        sa.Column("payment_method", sa.String(64), nullable=True),
        sa.Column("reference", sa.String(128), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("status", sa.String(32), nullable=False, server_default="draft"),  # draft, pending_approval, approved, rejected, reversed
        sa.Column("submitted_by_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("approved_by_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_capital_transactions_partnership_id", "capital_transactions", ["partnership_id"])

    op.create_table(
        "approval_requests",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("partnership_id", sa.Uuid(), sa.ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source_type", sa.String(32), nullable=False),  # daily_pnl, capital_transaction, reversal
        sa.Column("source_id", sa.Uuid(), nullable=False),
        sa.Column("submitter_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("reviewer_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("status", sa.String(32), nullable=False, server_default="pending"),  # pending, approved, rejected
        sa.Column("rejection_reason", sa.Text(), nullable=True),
        sa.Column("decision_time", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_approval_requests_part_status", "approval_requests", ["partnership_id", "status"])

    op.create_table(
        "ledger_accounts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("partnership_id", sa.Uuid(), sa.ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False),
        sa.Column("member_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("account_type", sa.String(32), nullable=False),  # CASH_OR_BROKER, CAPITAL, PARTNER_EQUITY, PNL_CLEARING
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "ledger_transactions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("partnership_id", sa.Uuid(), sa.ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source_type", sa.String(32), nullable=False),  # opening, daily_pnl, capital_deposit, capital_withdrawal, reversal
        sa.Column("source_id", sa.Uuid(), nullable=False),
        sa.Column("effective_date", sa.Date(), nullable=False),
        sa.Column("description", sa.String(255), nullable=False),
        sa.Column("reversal_of_id", sa.Uuid(), sa.ForeignKey("ledger_transactions.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ledger_transactions_part_date", "ledger_transactions", ["partnership_id", "effective_date"])

    op.create_table(
        "ledger_entries",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("transaction_id", sa.Uuid(), sa.ForeignKey("ledger_transactions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("account_id", sa.Uuid(), sa.ForeignKey("ledger_accounts.id"), nullable=False),
        sa.Column("debit", sa.Numeric(20, 2), nullable=False, server_default="0.00"),
        sa.Column("credit", sa.Numeric(20, 2), nullable=False, server_default="0.00"),
    )
    op.create_index("ix_ledger_entries_transaction_id", "ledger_entries", ["transaction_id"])
    op.create_index("ix_ledger_entries_account_id", "ledger_entries", ["account_id"])

    op.create_table(
        "partner_allocations",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("transaction_id", sa.Uuid(), sa.ForeignKey("ledger_transactions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("partnership_id", sa.Uuid(), sa.ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False),
        sa.Column("member_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("gross_profit", sa.Numeric(20, 2), nullable=False, server_default="0.00"),
        sa.Column("gross_loss", sa.Numeric(20, 2), nullable=False, server_default="0.00"),
        sa.Column("charges", sa.Numeric(20, 2), nullable=False, server_default="0.00"),
        sa.Column("net_amount", sa.Numeric(20, 2), nullable=False),
        sa.Column("ratio", sa.Numeric(6, 4), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_partner_allocations_part_member", "partner_allocations", ["partnership_id", "member_id"])


def downgrade() -> None:
    op.drop_table("partner_allocations")
    op.drop_table("ledger_entries")
    op.drop_table("ledger_transactions")
    op.drop_table("ledger_accounts")
    op.drop_table("approval_requests")
    op.drop_table("capital_transactions")
    op.drop_table("trading_charges")
    op.drop_table("trades")
    op.drop_table("daily_pnl")
