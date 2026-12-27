"""Authentication & authorization decorators using JWT Bearer tokens.

Author: Leo Zheng
"""

from __future__ import annotations

from functools import wraps
from typing import Callable

from flask import current_app, g, request

from app.models import User, UserRole
from app.services.auth_service import decode_access_token
from app.utils.exceptions import APIError


def _extract_bearer_token() -> str:
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        raise APIError(
            "Missing or malformed Authorization header.",
            status_code=401,
            code="UNAUTHORIZED",
        )
    token = header[len("Bearer ") :].strip()
    if not token:
        raise APIError("Access token is empty.", status_code=401, code="UNAUTHORIZED")
    return token


def jwt_required(fn: Callable) -> Callable:
    """Require a valid JWT and load the authenticated User onto flask.g.current_user."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _extract_bearer_token()
        payload = decode_access_token(
            token,
            secret_key=current_app.config["JWT_SECRET_KEY"],
            algorithm=current_app.config["JWT_ALGORITHM"],
        )
        user_id = int(payload["sub"])
        user = g.db.get(User, user_id)
        if user is None:
            raise APIError("Authenticated user no longer exists.", status_code=401, code="UNAUTHORIZED")
        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def admin_required(fn: Callable) -> Callable:
    """Require an authenticated Admin user; return 403 Forbidden for non-admin roles."""

    @wraps(fn)
    @jwt_required
    def wrapper(*args, **kwargs):
        if g.current_user.role != UserRole.ADMIN.value:
            raise APIError(
                "Administrator privileges are required for this action.",
                status_code=403,
                code="FORBIDDEN",
            )
        return fn(*args, **kwargs)

    return wrapper
