"""Create user sessions, partnership members, invitations, agreements, and password resets."""

import sqlalchemy as sa
from alembic import op

revision = "0002_phase2_auth_onboarding"
down_revision = "0001_core"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "user_sessions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("token_hash", name="uq_user_sessions_token_hash"),
    )
    op.create_index("ix_user_sessions_user_id", "user_sessions", ["user_id"])
    op.create_index("ix_user_sessions_token_hash", "user_sessions", ["token_hash"])

    op.create_table(
        "partnership_members",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("partnership_id", sa.Uuid(), sa.ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(32), nullable=False, server_default="partner"),
        sa.Column("joined_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("partnership_id", "user_id", name="uq_partnership_members_pair"),
    )
    op.create_index("ix_partnership_members_partnership_id", "partnership_members", ["partnership_id"])
    op.create_index("ix_partnership_members_user_id", "partnership_members", ["user_id"])

    op.create_table(
        "partnership_invitations",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("partnership_id", sa.Uuid(), sa.ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False),
        sa.Column("inviter_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("email", sa.String(254), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("token_hash", name="uq_partnership_invitations_token_hash"),
    )
    op.create_index("ix_partnership_invitations_partnership_id", "partnership_invitations", ["partnership_id"])

    op.create_table(
        "partnership_agreements",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("partnership_id", sa.Uuid(), sa.ForeignKey("partnerships.id", ondelete="CASCADE"), nullable=False),
        sa.Column("effective_date", sa.Date(), nullable=False),
        sa.Column("member_a_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("member_b_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("capital_a", sa.Numeric(20, 2), nullable=False, server_default="5000.00"),
        sa.Column("capital_b", sa.Numeric(20, 2), nullable=False, server_default="5000.00"),
        sa.Column("ratio_a", sa.Numeric(6, 4), nullable=False, server_default="0.5000"),
        sa.Column("ratio_b", sa.Numeric(6, 4), nullable=False, server_default="0.5000"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("confirmed_by_a_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("confirmed_by_b_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", sa.String(32), nullable=False, server_default="pending_confirmation"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_partnership_agreements_partnership_id", "partnership_agreements", ["partnership_id"])

    op.create_table(
        "password_resets",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("token_hash", name="uq_password_resets_token_hash"),
    )
    op.create_index("ix_password_resets_user_id", "password_resets", ["user_id"])


def downgrade() -> None:
    op.drop_table("password_resets")
    op.drop_table("partnership_agreements")
    op.drop_table("partnership_invitations")
    op.drop_table("partnership_members")
    op.drop_table("user_sessions")
