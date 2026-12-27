"""Customer order checkout and order history routes.

Author: Leo Zheng
"""

from __future__ import annotations

from flask import Blueprint, g, jsonify, request

from app.schemas import OrderCreateRequest
from app.services.order_service import create_order_transactional, list_user_orders
from app.utils.auth_decorators import jwt_required

orders_bp = Blueprint("orders", __name__, url_prefix="/api/orders")


@orders_bp.post("")
@jwt_required
def create_order():
    payload = OrderCreateRequest.model_validate(request.get_json(silent=True) or {})
    order = create_order_transactional(g.db, g.current_user, payload)
    return jsonify({"order": order}), 201


@orders_bp.get("/me")
@jwt_required
def my_orders():
    orders = list_user_orders(g.db, g.current_user.id)
    return jsonify({"orders": orders}), 200
