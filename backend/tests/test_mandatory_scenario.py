import uuid
from decimal import Decimal
from fastapi.testclient import TestClient

from tradesync import main
from tradesync.services.financial import calculate_trade_gross_and_net


def test_trade_calculations():
    # Long entry 100 exit 110 quantity 50 => gross 500
    gross, net = calculate_trade_gross_and_net(
        direction="LONG",
        entry_price=Decimal("100.00"),
        exit_price=Decimal("110.00"),
        quantity=50,
        charges=Decimal("20.00"),
    )
    assert gross == Decimal("500.00")
    assert net == Decimal("480.00")

    # Short entry 110 exit 100 quantity 50 => gross 500
    gross_s, net_s = calculate_trade_gross_and_net(
        direction="SHORT",
        entry_price=Decimal("110.00"),
        exit_price=Decimal("100.00"),
        quantity=50,
        charges=Decimal("20.00"),
    )
    assert gross_s == Decimal("500.00")
    assert net_s == Decimal("480.00")

    # Reverse price direction yields -500
    gross_rev, net_rev = calculate_trade_gross_and_net(
        direction="LONG",
        entry_price=Decimal("110.00"),
        exit_price=Decimal("100.00"),
        quantity=50,
        charges=Decimal("0.00"),
    )
    assert gross_rev == Decimal("-500.00")


def test_mandatory_acceptance_scenario():
    client = TestClient(main.app)

    # 1. Onboard Partner A & B
    email_a = f"partner_a_{uuid.uuid4().hex[:6]}@example.com"
    email_b = f"partner_b_{uuid.uuid4().hex[:6]}@example.com"

    res_a = client.post(
        "/api/v1/auth/register",
        json={"email": email_a, "password": "Password123!", "display_name": "Partner A"},
    )
    token_a = res_a.json()["session_token"]
    user_a_id = res_a.json()["user"]["id"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    res_b = client.post(
        "/api/v1/auth/register",
        json={"email": email_b, "password": "Password123!", "display_name": "Partner B"},
    )
    token_b = res_b.json()["session_token"]
    user_b_id = res_b.json()["user"]["id"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Partner A creates partnership
    part_res = client.post(
        "/api/v1/partnerships",
        headers=headers_a,
        json={
            "name": "TradeSync Mandatory Test",
            "currency": "INR",
            "timezone": "Asia/Kolkata",
            "start_date": "2026-04-01",
            "capital_a": 5000.00,
            "capital_b": 5000.00,
            "ratio_a": 0.5000,
            "ratio_b": 0.5000,
        },
    )
    part_id = part_res.json()["id"]

    # Invite Partner B
    inv_res = client.post(
        f"/api/v1/partnerships/{part_id}/invitations",
        headers=headers_a,
        json={"email": email_b},
    )
    inv_token = inv_res.json()["invitation_token"]

    # Partner B accepts
    client.post(
        "/api/v1/partnerships/invitations/accept",
        headers=headers_b,
        json={"token": inv_token},
    )

    # Partner B confirms opening agreement -> Posts opening ledger!
    confirm_res = client.post(
        f"/api/v1/partnerships/{part_id}/agreement/confirm",
        headers=headers_b,
    )
    assert confirm_res.json()["agreement_status"] == "active"

    # Verify Event 1: Opening
    dash1 = client.get(f"/api/v1/partnerships/{part_id}/dashboard", headers=headers_a).json()
    assert dash1["recorded_equity"] == "10000.00"
    assert dash1["net_pnl"] == "0.00"
    balances1 = {b["user_id"]: b["balance"] for b in dash1["partner_balances"]}
    assert balances1[user_a_id] == "5000.00"
    assert balances1[user_b_id] == "5000.00"

    # Event 2: Profit 1000, charges 50 => Net 950
    # Partner A submits daily pnl
    pnl1_res = client.post(
        f"/api/v1/partnerships/{part_id}/daily-pnl/quick",
        headers=headers_a,
        json={
            "trading_date": "2026-04-02",
            "gross_profit": 1000.00,
            "gross_loss": 0.00,
            "charges": 50.00,
            "notes": "Day 1 profit",
        },
    )
    assert pnl1_res.status_code == 201

    # Before approval, balances MUST BE UNCHANGED
    dash_unapproved = client.get(f"/api/v1/partnerships/{part_id}/dashboard", headers=headers_a).json()
    assert dash_unapproved["recorded_equity"] == "10000.00"

    # Partner A cannot approve own submission
    approvals_a = client.get(f"/api/v1/partnerships/{part_id}/approvals", headers=headers_a).json()
    app1_id = approvals_a[0]["id"]
    self_app = client.post(f"/api/v1/partnerships/{part_id}/approvals/{app1_id}/approve", headers=headers_a)
    assert self_app.status_code == 403

    # Partner B approves
    app_res = client.post(f"/api/v1/partnerships/{part_id}/approvals/{app1_id}/approve", headers=headers_b)
    assert app_res.status_code == 200

    # Repeat approval fails
    repeat_app = client.post(f"/api/v1/partnerships/{part_id}/approvals/{app1_id}/approve", headers=headers_b)
    assert repeat_app.status_code == 400

    # Verify Event 2 Balances
    dash2 = client.get(f"/api/v1/partnerships/{part_id}/dashboard", headers=headers_a).json()
    assert dash2["net_pnl"] == "950.00"
    assert dash2["recorded_equity"] == "10950.00"
    balances2 = {b["user_id"]: b["balance"] for b in dash2["partner_balances"]}
    assert balances2[user_a_id] == "5475.00"
    assert balances2[user_b_id] == "5475.00"

    # Event 3: Loss 400, charges 20 => Net -420
    pnl2_res = client.post(
        f"/api/v1/partnerships/{part_id}/daily-pnl/quick",
        headers=headers_b,
        json={
            "trading_date": "2026-04-03",
            "gross_profit": 0.00,
            "gross_loss": 400.00,
            "charges": 20.00,
            "notes": "Day 2 loss",
        },
    )
    approvals_b = client.get(f"/api/v1/partnerships/{part_id}/approvals", headers=headers_a).json()
    app2_id = approvals_b[0]["id"]

    # Partner A approves Day 2
    client.post(f"/api/v1/partnerships/{part_id}/approvals/{app2_id}/approve", headers=headers_a)

    # Verify Event 3 Balances
    dash3 = client.get(f"/api/v1/partnerships/{part_id}/dashboard", headers=headers_a).json()
    assert dash3["recorded_equity"] == "10530.00"
    balances3 = {b["user_id"]: b["balance"] for b in dash3["partner_balances"]}
    assert balances3[user_a_id] == "5265.00"
    assert balances3[user_b_id] == "5265.00"

    # Event 4: A withdraws 500
    # Overdraft attempt (withdraw 10000 when balance is 5265) should fail
    overdraft = client.post(
        f"/api/v1/partnerships/{part_id}/capital",
        headers=headers_a,
        json={
            "member_id": user_a_id,
            "kind": "WITHDRAWAL",
            "amount": 10000.00,
            "transaction_date": "2026-04-04",
        },
    )
    assert overdraft.status_code == 400

    # Valid withdrawal of 500
    with_res = client.post(
        f"/api/v1/partnerships/{part_id}/capital",
        headers=headers_a,
        json={
            "member_id": user_a_id,
            "kind": "WITHDRAWAL",
            "amount": 500.00,
            "transaction_date": "2026-04-04",
        },
    )
    assert with_res.status_code == 201

    approvals_cap = client.get(f"/api/v1/partnerships/{part_id}/approvals", headers=headers_b).json()
    app3_id = approvals_cap[0]["id"]
    # Partner B approves withdrawal
    client.post(f"/api/v1/partnerships/{part_id}/approvals/{app3_id}/approve", headers=headers_b)

    # Verify Final Scenario Balances:
    dash_final = client.get(f"/api/v1/partnerships/{part_id}/dashboard", headers=headers_a).json()
    assert dash_final["recorded_equity"] == "10030.00"
    assert dash_final["gross_profit"] == "1000.00"
    assert dash_final["gross_loss"] == "400.00"
    assert dash_final["charges"] == "70.00"
    assert dash_final["net_pnl"] == "530.00"
    assert dash_final["withdrawals"] == "500.00"

    final_balances = {b["user_id"]: b for b in dash_final["partner_balances"]}
    assert final_balances[user_a_id]["balance"] == "4765.00"
    assert final_balances[user_b_id]["balance"] == "5265.00"
    assert final_balances[user_a_id]["allocated_net_pnl"] == "265.00"
    assert final_balances[user_b_id]["allocated_net_pnl"] == "265.00"

    # Reconcile with double-entry Ledger
    ledger_res = client.get(f"/api/v1/partnerships/{part_id}/ledger", headers=headers_a).json()
    assert len(ledger_res) == 4  # opening, day 1, day 2, withdrawal
