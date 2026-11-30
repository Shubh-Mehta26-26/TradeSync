from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_EVEN
from typing import Optional, Tuple
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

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
    Trade,
    TradingCharge,
    User,
)

PAISE = Decimal("0.01")


def calculate_trade_gross_and_net(
    direction: str,
    entry_price: Decimal,
    exit_price: Decimal,
    quantity: int,
    charges: Decimal,
) -> Tuple[Decimal, Decimal]:
    qty = Decimal(quantity)
    if direction.upper() == "LONG":
        gross = (exit_price - entry_price) * qty
    elif direction.upper() == "SHORT":
        gross = (entry_price - exit_price) * qty
    else:
        raise ValueError(f"Invalid direction: {direction}")

    gross_rounded = gross.quantize(PAISE, rounding=ROUND_HALF_EVEN)
    charges_rounded = charges.quantize(PAISE, rounding=ROUND_HALF_EVEN)
    net = (gross_rounded - charges_rounded).quantize(PAISE, rounding=ROUND_HALF_EVEN)
    return gross_rounded, net


def get_or_create_ledger_accounts(partnership_id: UUID, db: Session) -> dict[str, LedgerAccount]:
    accounts = db.execute(
        select(LedgerAccount).where(LedgerAccount.partnership_id == partnership_id)
    ).scalars().all()

    acc_map = {}
    for acc in accounts:
        if acc.account_type == "CASH_OR_BROKER":
            acc_map["cash"] = acc
        elif acc.account_type == "PARTNER_EQUITY" and acc.member_id:
            acc_map[f"equity_{acc.member_id}"] = acc

    if "cash" not in acc_map:
        cash_acc = LedgerAccount(
            partnership_id=partnership_id,
            account_type="CASH_OR_BROKER",
            name="Cash / Brokerage Margin",
        )
        db.add(cash_acc)
        db.flush()
        acc_map["cash"] = cash_acc

    # Ensure accounts for members
    members = db.execute(
        select(PartnershipMember).where(PartnershipMember.partnership_id == partnership_id)
    ).scalars().all()

    for m in members:
        key = f"equity_{m.user_id}"
        if key not in acc_map:
            user = db.get(User, m.user_id)
            name = f"Partner Equity - {user.display_name if user else m.user_id}"
            eq_acc = LedgerAccount(
                partnership_id=partnership_id,
                member_id=m.user_id,
                account_type="PARTNER_EQUITY",
                name=name,
            )
            db.add(eq_acc)
            db.flush()
            acc_map[key] = eq_acc

    return acc_map


def get_member_balance(partnership_id: UUID, user_id: UUID, db: Session) -> Decimal:
    accounts = get_or_create_ledger_accounts(partnership_id, db)
    key = f"equity_{user_id}"
    eq_acc = accounts.get(key)
    if not eq_acc:
        return Decimal("0.00")

    entries = db.execute(
        select(LedgerEntry).where(LedgerEntry.account_id == eq_acc.id)
    ).scalars().all()

    # In equity accounts, Credit increases balance, Debit decreases balance
    balance = sum((e.credit - e.debit for e in entries), Decimal("0.00"))
    return balance.quantize(PAISE, rounding=ROUND_HALF_EVEN)


def get_partnership_equity(partnership_id: UUID, db: Session) -> Decimal:
    members = db.execute(
        select(PartnershipMember).where(PartnershipMember.partnership_id == partnership_id)
    ).scalars().all()
    total = sum((get_member_balance(partnership_id, m.user_id, db) for m in members), Decimal("0.00"))
    return total.quantize(PAISE, rounding=ROUND_HALF_EVEN)


def post_opening_balances_if_needed(partnership_id: UUID, agreement: PartnershipAgreement, db: Session) -> Optional[LedgerTransaction]:
    # Check if opening already posted
    existing = db.execute(
        select(LedgerTransaction)
        .where(LedgerTransaction.partnership_id == partnership_id)
        .where(LedgerTransaction.source_type == "opening")
    ).scalar_one_or_none()

    if existing:
        return existing

    if not agreement.member_b_id:
        return None

    accounts = get_or_create_ledger_accounts(partnership_id, db)
    cash_acc = accounts["cash"]
    acc_a = accounts.get(f"equity_{agreement.member_a_id}")
    acc_b = accounts.get(f"equity_{agreement.member_b_id}")

    total_opening = agreement.capital_a + agreement.capital_b

    tx = LedgerTransaction(
        partnership_id=partnership_id,
        source_type="opening",
        source_id=agreement.id,
        effective_date=agreement.effective_date,
        description=f"Opening capital contributions: ₹{agreement.capital_a} and ₹{agreement.capital_b}",
    )
    db.add(tx)
    db.flush()

    # Balanced entries: Debit cash, credit partner equities
    db.add(LedgerEntry(transaction_id=tx.id, account_id=cash_acc.id, debit=total_opening, credit=Decimal("0.00")))
    db.add(LedgerEntry(transaction_id=tx.id, account_id=acc_a.id, debit=Decimal("0.00"), credit=agreement.capital_a))
    db.add(LedgerEntry(transaction_id=tx.id, account_id=acc_b.id, debit=Decimal("0.00"), credit=agreement.capital_b))
    db.commit()
    return tx


def allocate_and_post_daily_pnl(daily_pnl: DailyPnL, db: Session) -> LedgerTransaction:
    # Check if already posted
    existing = db.execute(
        select(LedgerTransaction)
        .where(LedgerTransaction.partnership_id == daily_pnl.partnership_id)
        .where(LedgerTransaction.source_type == "daily_pnl")
        .where(LedgerTransaction.source_id == daily_pnl.id)
    ).scalar_one_or_none()
    if existing:
        return existing

    # Find effective agreement on trading_date
    agreement = db.execute(
        select(PartnershipAgreement)
        .where(PartnershipAgreement.partnership_id == daily_pnl.partnership_id)
        .where(PartnershipAgreement.effective_date <= daily_pnl.trading_date)
        .where(PartnershipAgreement.status == "active")
        .order_by(PartnershipAgreement.effective_date.desc(), PartnershipAgreement.created_at.desc())
    ).scalar_one_or_none()

    # Fall back to the earliest active agreement (the initial agreement) if trading date is before agreement timestamp
    if not agreement:
        agreement = db.execute(
            select(PartnershipAgreement)
            .where(PartnershipAgreement.partnership_id == daily_pnl.partnership_id)
            .where(PartnershipAgreement.status == "active")
            .order_by(PartnershipAgreement.effective_date.asc(), PartnershipAgreement.created_at.asc())
        ).scalar_one_or_none()

    if not agreement or not agreement.member_b_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Active partnership agreement required to post daily P&L",
        )

    # Sort members in stable ID order
    m1_id, m2_id = agreement.member_a_id, agreement.member_b_id
    r1, r2 = agreement.ratio_a, agreement.ratio_b
    if str(m2_id) < str(m1_id):
        m1_id, m2_id = m2_id, m1_id
        r1, r2 = r2, r1

    net_pnl = daily_pnl.net_pnl
    # Half-even round for first member; remainder to second so allocations sum exactly to net_pnl
    alloc_1 = (net_pnl * r1).quantize(PAISE, rounding=ROUND_HALF_EVEN)
    alloc_2 = net_pnl - alloc_1

    # Same exact rule for gross profit, gross loss, charges components
    gp_1 = (daily_pnl.gross_profit * r1).quantize(PAISE, rounding=ROUND_HALF_EVEN)
    gp_2 = daily_pnl.gross_profit - gp_1

    gl_1 = (daily_pnl.gross_loss * r1).quantize(PAISE, rounding=ROUND_HALF_EVEN)
    gl_2 = daily_pnl.gross_loss - gl_1

    ch_1 = (daily_pnl.charges * r1).quantize(PAISE, rounding=ROUND_HALF_EVEN)
    ch_2 = daily_pnl.charges - ch_1

    accounts = get_or_create_ledger_accounts(daily_pnl.partnership_id, db)
    cash_acc = accounts["cash"]
    acc_1 = accounts[f"equity_{m1_id}"]
    acc_2 = accounts[f"equity_{m2_id}"]

    tx = LedgerTransaction(
        partnership_id=daily_pnl.partnership_id,
        source_type="daily_pnl",
        source_id=daily_pnl.id,
        effective_date=daily_pnl.trading_date,
        description=f"Trading P&L for {daily_pnl.trading_date}: Net ₹{net_pnl} (Gross ₹{daily_pnl.gross_profit}, Loss ₹{daily_pnl.gross_loss}, Charges ₹{daily_pnl.charges})",
    )
    db.add(tx)
    db.flush()

    # Balanced ledger entries:
    # If net_pnl >= 0 (gain):
    #   Debit Cash: net_pnl
    #   Credit Partner 1 Equity: alloc_1
    #   Credit Partner 2 Equity: alloc_2
    # If net_pnl < 0 (loss):
    #   Credit Cash: abs(net_pnl)
    #   Debit Partner 1 Equity: abs(alloc_1)
    #   Debit Partner 2 Equity: abs(alloc_2)
    if net_pnl >= 0:
        db.add(LedgerEntry(transaction_id=tx.id, account_id=cash_acc.id, debit=net_pnl, credit=Decimal("0.00")))
        db.add(LedgerEntry(transaction_id=tx.id, account_id=acc_1.id, debit=Decimal("0.00"), credit=alloc_1))
        db.add(LedgerEntry(transaction_id=tx.id, account_id=acc_2.id, debit=Decimal("0.00"), credit=alloc_2))
    else:
        abs_net = abs(net_pnl)
        abs_1 = abs(alloc_1)
        abs_2 = abs(alloc_2)
        db.add(LedgerEntry(transaction_id=tx.id, account_id=cash_acc.id, debit=Decimal("0.00"), credit=abs_net))
        db.add(LedgerEntry(transaction_id=tx.id, account_id=acc_1.id, debit=abs_1, credit=Decimal("0.00")))
        db.add(LedgerEntry(transaction_id=tx.id, account_id=acc_2.id, debit=abs_2, credit=Decimal("0.00")))

    # Partner allocations record
    db.add(
        PartnerAllocation(
            transaction_id=tx.id,
            partnership_id=daily_pnl.partnership_id,
            member_id=m1_id,
            gross_profit=gp_1,
            gross_loss=gl_1,
            charges=ch_1,
            net_amount=alloc_1,
            ratio=r1,
        )
    )
    db.add(
        PartnerAllocation(
            transaction_id=tx.id,
            partnership_id=daily_pnl.partnership_id,
            member_id=m2_id,
            gross_profit=gp_2,
            gross_loss=gl_2,
            charges=ch_2,
            net_amount=alloc_2,
            ratio=r2,
        )
    )
    return tx


def post_capital_transaction(cap: CapitalTransaction, db: Session) -> LedgerTransaction:
    # Check if already posted
    existing = db.execute(
        select(LedgerTransaction)
        .where(LedgerTransaction.partnership_id == cap.partnership_id)
        .where(LedgerTransaction.source_id == cap.id)
    ).scalar_one_or_none()
    if existing:
        return existing

    accounts = get_or_create_ledger_accounts(cap.partnership_id, db)
    cash_acc = accounts["cash"]
    member_acc = accounts[f"equity_{cap.member_id}"]

    if cap.kind == "DEPOSIT":
        tx = LedgerTransaction(
            partnership_id=cap.partnership_id,
            source_type="capital_deposit",
            source_id=cap.id,
            effective_date=cap.transaction_date,
            description=f"Capital deposit by partner: ₹{cap.amount}",
        )
        db.add(tx)
        db.flush()
        # Debit Cash, Credit Member Equity
        db.add(LedgerEntry(transaction_id=tx.id, account_id=cash_acc.id, debit=cap.amount, credit=Decimal("0.00")))
        db.add(LedgerEntry(transaction_id=tx.id, account_id=member_acc.id, debit=Decimal("0.00"), credit=cap.amount))

    elif cap.kind == "WITHDRAWAL":
        # Check available balance under lock
        balance = get_member_balance(cap.partnership_id, cap.member_id, db)
        if balance < cap.amount:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Withdrawal of ₹{cap.amount} exceeds available partner balance of ₹{balance}",
            )

        tx = LedgerTransaction(
            partnership_id=cap.partnership_id,
            source_type="capital_withdrawal",
            source_id=cap.id,
            effective_date=cap.transaction_date,
            description=f"Capital withdrawal by partner: ₹{cap.amount}",
        )
        db.add(tx)
        db.flush()
        # Debit Member Equity, Credit Cash
        db.add(LedgerEntry(transaction_id=tx.id, account_id=member_acc.id, debit=cap.amount, credit=Decimal("0.00")))
        db.add(LedgerEntry(transaction_id=tx.id, account_id=cash_acc.id, debit=Decimal("0.00"), credit=cap.amount))
    else:
        raise ValueError(f"Unknown capital transaction kind: {cap.kind}")

    return tx
