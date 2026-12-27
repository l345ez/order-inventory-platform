"""Authentication routes: register, login, demo-login, and current user profile.

Author: Leo Zheng
"""

from __future__ import annotations

from flask import Blueprint, current_app, g, jsonify, request

from app.schemas import DemoLoginRequest, LoginRequest, RegisterRequest
from app.services.auth_service import (
    authenticate_user,
    create_access_token,
    get_demo_user,
    register_user,
)
from app.utils.auth_decorators import jwt_required

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _token_response(user, status_code: int = 200):
    token = create_access_token(
        user,
        secret_key=current_app.config["JWT_SECRET_KEY"],
        algorithm=current_app.config["JWT_ALGORITHM"],
        expires_hours=current_app.config["JWT_ACCESS_TOKEN_EXPIRES_HOURS"],
    )
    return jsonify({"access_token": token, "token_type": "Bearer", "user": user.to_dict()}), status_code


@auth_bp.post("/register")
def register():
    payload = RegisterRequest.model_validate(request.get_json(silent=True) or {})
    user = register_user(g.db, payload)
    return _token_response(user, status_code=201)


@auth_bp.post("/login")
def login():
    payload = LoginRequest.model_validate(request.get_json(silent=True) or {})
    user = authenticate_user(g.db, payload)
    return _token_response(user, status_code=200)


@auth_bp.post("/demo-login")
def demo_login():
    payload = DemoLoginRequest.model_validate(request.get_json(silent=True) or {})
    user = get_demo_user(g.db, payload.role)
    return _token_response(user, status_code=200)


@auth_bp.get("/me")
@jwt_required
def get_me():
    return jsonify({"user": g.current_user.to_dict()}), 200
