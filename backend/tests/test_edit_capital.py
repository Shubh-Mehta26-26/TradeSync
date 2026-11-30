import uuid
from decimal import Decimal
from fastapi.testclient import TestClient

from tradesync import main


def test_edit_and_cancel_pending_capital_and_agreement():
    client = TestClient(main.app)

    # 1. Onboard Partner A & B
    email_a = f"edit_test_a_{uuid.uuid4().hex[:6]}@example.com"
    email_b = f"edit_test_b_{uuid.uuid4().hex[:6]}@example.com"

    res_a = client.post(
        "/api/v1/auth/register",
        json={"email": email_a, "password": "Password123!", "display_name": "Partner A"},
    )
    headers_a = {"Authorization": f"Bearer {res_a.json()['session_token']}"}
    user_a_id = res_a.json()["user"]["id"]

    res_b = client.post(
        "/api/v1/auth/register",
        json={"email": email_b, "password": "Password123!", "display_name": "Partner B"},
    )
    headers_b = {"Authorization": f"Bearer {res_b.json()['session_token']}"}

    part_res = client.post(
        "/api/v1/partnerships",
        headers=headers_a,
        json={
            "name": "Edit Test Partnership",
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

    # Partner B joins & confirms
    inv_res = client.post(
        f"/api/v1/partnerships/{part_id}/invitations",
        headers=headers_a,
        json={"email": email_b},
    )
    client.post(
        "/api/v1/partnerships/invitations/accept",
        headers=headers_b,
        json={"token": inv_res.json()["invitation_token"]},
    )
    client.post(
        f"/api/v1/partnerships/{part_id}/agreement/confirm",
        headers=headers_b,
    )

    # 2. Partner A mistakenly submits a withdrawal of 3000
    with_res = client.post(
        f"/api/v1/partnerships/{part_id}/capital",
        headers=headers_a,
        json={
            "member_id": user_a_id,
            "kind": "WITHDRAWAL",
            "amount": 3000.00,
            "transaction_date": "2026-04-02",
        },
    )
    assert with_res.status_code == 201
    tx_id = with_res.json()["id"]

    # Check pending in approvals
    apps = client.get(f"/api/v1/partnerships/{part_id}/approvals", headers=headers_a).json()
    assert any(a["source_id"] == tx_id for a in apps)

    # 3. Partner A edits the pending transaction amount to 1000
    edit_res = client.put(
        f"/api/v1/partnerships/{part_id}/capital/{tx_id}",
        headers=headers_a,
        json={"amount": 1000.00, "notes": "Corrected amount"},
    )
    assert edit_res.status_code == 200
    assert edit_res.json()["amount"] == "1000.00"

    # 4. Partner A cancels / deletes the transaction
    del_res = client.delete(
        f"/api/v1/partnerships/{part_id}/capital/{tx_id}",
        headers=headers_a,
    )
    assert del_res.status_code == 200

    # Ensure approval request is gone
    apps_after = client.get(f"/api/v1/partnerships/{part_id}/approvals", headers=headers_a).json()
    assert not any(a["source_id"] == tx_id for a in apps_after)

    # 5. Partner A updates Initial Opening Capital from 5000 to 0 (since they haven't given money yet)
    patch_agree = client.patch(
        f"/api/v1/partnerships/{part_id}/agreement",
        headers=headers_a,
        json={"capital_a": 0.00, "capital_b": 0.00},
    )
    assert patch_agree.status_code == 200
    assert patch_agree.json()["capital_a"] == "0.00"

    # Verify dashboard reflects new 0 opening capital and equity
    dash = client.get(f"/api/v1/partnerships/{part_id}/dashboard", headers=headers_a).json()
    assert dash["recorded_equity"] == "0.00"
