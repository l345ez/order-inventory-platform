"""Authentication, password hashing (bcrypt), and JWT token service.

Author: Leo Zheng
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models import User, UserRole
from app.schemas import LoginRequest, RegisterRequest
from app.utils.exceptions import APIError

DEMO_ACCOUNTS: dict[str, dict[str, str]] = {
    "customer": {
        "username": "alex_chen",
        "email": "customer@keydesk.demo",
    },
    "admin": {
        "username": "leo_admin",
        "email": "admin@keydesk.demo",
    },
}


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    hashed = bcrypt.hashpw(plain_password.encode("utf-8"), bcrypt.gensalt())
    return hashed.decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(
    user: User,
    secret_key: str,
    algorithm: str = "HS256",
    expires_hours: int = 24,
) -> str:
    """Issue a signed JWT containing user identity and RBAC role."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "username": user.username,
        "role": user.role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=expires_hours)).timestamp()),
    }
    return jwt.encode(payload, secret_key, algorithm=algorithm)


def decode_access_token(token: str, secret_key: str, algorithm: str = "HS256") -> dict:
    """Decode and validate a JWT access token."""
    try:
        return jwt.decode(token, secret_key, algorithms=[algorithm])
    except jwt.ExpiredSignatureError as exc:
        raise APIError("Access token has expired.", status_code=401, code="TOKEN_EXPIRED") from exc
    except jwt.InvalidTokenError as exc:
        raise APIError("Invalid access token.", status_code=401, code="INVALID_TOKEN") from exc


def register_user(db: Session, payload: RegisterRequest) -> User:
    """Register a new Customer account with bcrypt password hashing."""
    existing = db.execute(
        select(User).where(
            or_(
                User.username.ilike(payload.username),
                User.email.ilike(str(payload.email)),
            )
        )
    ).scalar_one_or_none()
    if existing is not None:
        if existing.username.lower() == payload.username.lower():
            raise APIError("Username is already taken.", status_code=409, code="USERNAME_EXISTS")
        raise APIError("Email is already registered.", status_code=409, code="EMAIL_EXISTS")

    user = User(
        username=payload.username,
        email=str(payload.email).lower(),
        password_hash=hash_password(payload.password),
        role=UserRole.CUSTOMER.value,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, payload: LoginRequest) -> User:
    """Authenticate a user by username or email and verify bcrypt hash."""
    user = db.execute(
        select(User).where(
            or_(
                User.username.ilike(payload.identifier),
                User.email.ilike(payload.identifier),
            )
        )
    ).scalar_one_or_none()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise APIError(
            "Invalid username/email or password.",
            status_code=401,
            code="INVALID_CREDENTIALS",
        )
    return user


def get_demo_user(db: Session, role: str) -> User:
    """Retrieve the seeded demo account for one-click role switching."""
    account = DEMO_ACCOUNTS.get(role)
    if account is None:
        raise APIError("Unsupported demo role.", status_code=400, code="INVALID_ROLE")

    user = db.execute(
        select(User).where(User.email == account["email"])
    ).scalar_one_or_none()
    if user is None:
        raise APIError(
            "Demo accounts are not seeded yet. Run database seeding first.",
            status_code=503,
            code="DEMO_NOT_SEEDED",
        )
    return user
