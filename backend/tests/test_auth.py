"""Authentication, bcrypt hashing, and JWT validation tests.

Author: Leo Zheng
"""

from __future__ import annotations

from sqlalchemy import select

from app.models import User
from tests.conftest import auth_headers


def test_register_hashes_password_with_bcrypt_and_issues_jwt(client, app):
    resp = client.post(
        "/api/auth/register",
        json={
            "username": "jordan_dev",
            "email": "jordan@example.com",
            "password": "StrongPassword99!",
        },
    )
    assert resp.status_code == 201
    data = resp.get_json()
    assert data["user"]["username"] == "jordan_dev"
    assert data["user"]["role"] == "customer"
    assert "access_token" in data

    # Verify password is stored as a bcrypt hash, never plaintext
    with app.extensions["db_session_factory"]() as db:
        user = db.execute(select(User).where(User.username == "jordan_dev")).scalar_one()
        assert user.password_hash != "StrongPassword99!"
        assert user.password_hash.startswith("$2b$")


def test_login_and_me_endpoint(client):
    login_resp = client.post(
        "/api/auth/login",
        json={"identifier": "customer@keydesk.demo", "password": "DemoPass123!"},
    )
    assert login_resp.status_code == 200
    token = login_resp.get_json()["access_token"]

    me_resp = client.get("/api/auth/me", headers=auth_headers(token))
    assert me_resp.status_code == 200
    assert me_resp.get_json()["user"]["username"] == "alex_chen"


def test_login_rejects_wrong_password(client):
    resp = client.post(
        "/api/auth/login",
        json={"identifier": "alex_chen", "password": "WrongPassword!"},
    )
    assert resp.status_code == 401
    assert resp.get_json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_protected_endpoint_rejects_missing_or_invalid_jwt(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=auth_headers("not-a-valid-jwt")).status_code == 401
