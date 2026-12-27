"""Pytest fixtures for KeyDesk backend integration tests.

Supports both PostgreSQL (via TEST_DATABASE_URL in CI) and SQLite in-memory locally.

Author: Leo Zheng
"""

from __future__ import annotations

import os
import pytest

from app import create_app
from app.database import Base
from app.services.seed_service import reset_demo_data


@pytest.fixture()
def app():
    test_db_url = os.getenv("TEST_DATABASE_URL", "sqlite:///:memory:")
    flask_app = create_app(
        {
            "TESTING": True,
            "DATABASE_URL": test_db_url,
            "JWT_SECRET_KEY": "pytest-secret-key-for-keydesk-tests",
            "AUTO_SEED_DEMO_DATA": False,
        }
    )

    engine = flask_app.extensions["db_engine"]
    session_factory = flask_app.extensions["db_session_factory"]

    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with session_factory() as db:
        reset_demo_data(db)

    yield flask_app

    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture()
def client(app):
    return app.test_client()


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def customer_token(client) -> str:
    resp = client.post("/api/auth/demo-login", json={"role": "customer"})
    assert resp.status_code == 200
    return resp.get_json()["access_token"]


@pytest.fixture()
def admin_token(client) -> str:
    resp = client.post("/api/auth/demo-login", json={"role": "admin"})
    assert resp.status_code == 200
    return resp.get_json()["access_token"]
