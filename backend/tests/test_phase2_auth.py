import uuid
from decimal import Decimal
from fastapi.testclient import TestClient

from tradesync import main


def test_phase2_full_workflow():
    client = TestClient(main.app)

    # 1. Register Partner A
    email_a = f"partner_a_{uuid.uuid4().hex[:6]}@example.com"
    res_a = client.post(
        "/api/v1/auth/register",
        json={"email": email_a, "password": "Password123!", "display_name": "Partner Alpha"},
    )
    assert res_a.status_code == 201, res_a.text
    data_a = res_a.json()
    token_a = data_a["session_token"]
    user_a_id = data_a["user"]["id"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    # Verify duplicate registration fails
    dup_res = client.post(
        "/api/v1/auth/register",
        json={"email": email_a, "password": "Password123!", "display_name": "Duplicate"},
    )
    assert dup_res.status_code == 409

    # 2. Register Partner B
    email_b = f"partner_b_{uuid.uuid4().hex[:6]}@example.com"
    res_b = client.post(
        "/api/v1/auth/register",
        json={"email": email_b, "password": "Password123!", "display_name": "Partner Beta"},
    )
    assert res_b.status_code == 201
    data_b = res_b.json()
    token_b = data_b["session_token"]
    user_b_id = data_b["user"]["id"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # 3. Test Login
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": email_a, "password": "Password123!"},
    )
    assert login_res.status_code == 200
    assert "tradesync_session" in login_res.cookies

    # Failed login
    fail_res = client.post(
        "/api/v1/auth/login",
        json={"email": email_a, "password": "WrongPassword!"},
    )
    assert fail_res.status_code == 401

    # 4. Profile and Profile update
    me_res = client.get("/api/v1/auth/me", headers=headers_a)
    assert me_res.status_code == 200
    assert me_res.json()["email"] == email_a

    patch_res = client.patch("/api/v1/auth/profile", headers=headers_a, json={"display_name": "Partner Alpha Edited"})
    assert patch_res.status_code == 200
    assert patch_res.json()["display_name"] == "Partner Alpha Edited"

    # 5. Partner A creates partnership
    # Invalid ratios sum
    bad_part = client.post(
        "/api/v1/partnerships",
        headers=headers_a,
        json={
            "name": "AlphaBeta Trading",
            "currency": "INR",
            "timezone": "Asia/Kolkata",
            "start_date": "2026-04-01",
            "capital_a": 5000.0,
            "capital_b": 5000.0,
            "ratio_a": 0.6,
            "ratio_b": 0.5,  # 1.1 != 1.0
        },
    )
    assert bad_part.status_code == 400

    # Valid partnership creation
    part_res = client.post(
        "/api/v1/partnerships",
        headers=headers_a,
        json={
            "name": "AlphaBeta Trading",
            "currency": "INR",
            "timezone": "Asia/Kolkata",
            "start_date": "2026-04-01",
            "capital_a": 5000.00,
            "capital_b": 5000.00,
            "ratio_a": 0.5000,
            "ratio_b": 0.5000,
            "notes": "Standard 50-50 partnership",
        },
    )
    assert part_res.status_code == 201, part_res.text
    part_data = part_res.json()
    part_id = part_data["id"]
    assert part_data["name"] == "AlphaBeta Trading"
    assert part_data["agreement"]["status"] == "pending_confirmation"
    assert part_data["agreement"]["confirmed_by_a_at"] is not None
    assert part_data["agreement"]["confirmed_by_b_at"] is None

    # 6. Foreign user access check (Partner B cannot access before joining)
    foreign_get = client.get(f"/api/v1/partnerships/{part_id}", headers=headers_b)
    assert foreign_get.status_code == 403

    # 7. Partner A invites Partner B
    inv_res = client.post(
        f"/api/v1/partnerships/{part_id}/invitations",
        headers=headers_a,
        json={"email": email_b},
    )
    assert inv_res.status_code == 200, inv_res.text
    inv_token = inv_res.json()["invitation_token"]

    # 8. Validate invitation token
    val_res = client.get(f"/api/v1/partnerships/invitations/validate?token={inv_token}")
    assert val_res.status_code == 200
    assert val_res.json()["valid"] is True
    assert val_res.json()["partnership_name"] == "AlphaBeta Trading"

    # 9. Partner B accepts invitation
    accept_res = client.post(
        "/api/v1/partnerships/invitations/accept",
        headers=headers_b,
        json={"token": inv_token},
    )
    assert accept_res.status_code == 200

    # Replay invitation fails
    replay_res = client.post(
        "/api/v1/partnerships/invitations/accept",
        headers=headers_b,
        json={"token": inv_token},
    )
    assert replay_res.status_code == 400

    # 10. Member capacity: Register 3rd user C and try to invite / join
    email_c = f"partner_c_{uuid.uuid4().hex[:6]}@example.com"
    res_c = client.post(
        "/api/v1/auth/register",
        json={"email": email_c, "password": "Password123!", "display_name": "Partner Gamma"},
    )
    headers_c = {"Authorization": f"Bearer {res_c.json()['session_token']}"}

    # Invite 3rd member should fail capacity check (already 2 partners)
    full_inv = client.post(
        f"/api/v1/partnerships/{part_id}/invitations",
        headers=headers_a,
        json={"email": email_c},
    )
    assert full_inv.status_code == 400
    assert "already full" in full_inv.json()["detail"].lower()

    # User C cannot access partnership
    c_access = client.get(f"/api/v1/partnerships/{part_id}", headers=headers_c)
    assert c_access.status_code == 403

    # 11. Partner B confirms agreement
    confirm_b = client.post(
        f"/api/v1/partnerships/{part_id}/agreement/confirm",
        headers=headers_b,
    )
    assert confirm_b.status_code == 200
    assert confirm_b.json()["agreement_status"] == "active"

    # Verify both see active agreement
    view_a = client.get(f"/api/v1/partnerships/{part_id}", headers=headers_a)
    assert view_a.status_code == 200
    assert view_a.json()["agreement"]["status"] == "active"
    assert view_a.json()["agreement"]["confirmed_by_b_at"] is not None

    view_b = client.get(f"/api/v1/partnerships/{part_id}", headers=headers_b)
    assert view_b.status_code == 200
    assert view_b.json()["agreement"]["status"] == "active"

    # 12. Password change and reset test
    pw_chg = client.post(
        "/api/v1/auth/change-password",
        headers=headers_a,
        json={"old_password": "Password123!", "new_password": "NewStrongPassword456!"},
    )
    assert pw_chg.status_code == 200

    # Old password no longer works
    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": email_a, "password": "Password123!"},
    )
    assert old_login.status_code == 401

    # New password works
    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": email_a, "password": "NewStrongPassword456!"},
    )
    assert new_login.status_code == 200

    # Forgot password flow
    forgot = client.post("/api/v1/auth/forgot-password", json={"email": email_a})
    assert forgot.status_code == 200
    reset_tok = forgot.json()["reset_token"]

    reset_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_tok, "new_password": "ResetPassword789!"},
    )
    assert reset_res.status_code == 200

    # 13. Logout
    logout_res = client.post("/api/v1/auth/logout", headers=headers_a)
    assert logout_res.status_code == 200

    # Revoked session is denied
    revoked_me = client.get("/api/v1/auth/me", headers=headers_a)
    assert revoked_me.status_code == 401
