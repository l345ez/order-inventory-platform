"""Admin dashboard, inventory management, order fulfillment, and Demo Reset routes.

All endpoints strictly enforce @admin_required and return 403 Forbidden for Customer tokens.

Author: Leo Zheng
"""

from __future__ import annotations

from flask import Blueprint, current_app, g, jsonify, request

from app.schemas import OrderStatusUpdateRequest, ProductCreateRequest, ProductUpdateRequest
from app.services.order_service import (
    get_admin_dashboard_metrics,
    list_all_orders,
    update_order_status,
)
from app.services.product_service import (
    create_product,
    list_catalog_products,
    update_product,
)
from app.services.auth_service import create_access_token, get_demo_user
from app.services.seed_service import reset_demo_data
from app.utils.auth_decorators import admin_required

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/dashboard")
@admin_required
def dashboard_metrics():
    data = get_admin_dashboard_metrics(
        g.db, low_threshold=current_app.config["LOW_STOCK_THRESHOLD"]
    )
    return jsonify(data), 200


@admin_bp.get("/products")
@admin_required
def admin_list_products():
    search = request.args.get("search", "")
    category = request.args.get("category", "")
    sort = request.args.get("sort", "featured")
    page = request.args.get("page", default=1, type=int) or 1
    per_page = request.args.get("per_page", default=50, type=int) or 50

    result = list_catalog_products(
        g.db,
        search=search,
        category=category,
        sort=sort,
        page=page,
        per_page=per_page,
        include_inactive=True,
        low_threshold=current_app.config["LOW_STOCK_THRESHOLD"],
    )
    return jsonify(result), 200


@admin_bp.post("/products")
@admin_required
def admin_create_product():
    payload = ProductCreateRequest.model_validate(request.get_json(silent=True) or {})
    product = create_product(
        g.db, payload, low_threshold=current_app.config["LOW_STOCK_THRESHOLD"]
    )
    return jsonify({"product": product}), 201


@admin_bp.patch("/products/<int:product_id>")
@admin_required
def admin_update_product(product_id: int):
    payload = ProductUpdateRequest.model_validate(request.get_json(silent=True) or {})
    product = update_product(
        g.db,
        product_id,
        payload,
        low_threshold=current_app.config["LOW_STOCK_THRESHOLD"],
    )
    return jsonify({"product": product}), 200


@admin_bp.get("/orders")
@admin_required
def admin_list_orders():
    status_filter = request.args.get("status", "")
    orders = list_all_orders(g.db, status_filter=status_filter)
    return jsonify({"orders": orders}), 200


@admin_bp.patch("/orders/<int:order_id>/status")
@admin_required
def admin_update_order_status(order_id: int):
    payload = OrderStatusUpdateRequest.model_validate(request.get_json(silent=True) or {})
    order = update_order_status(g.db, order_id, payload.status)
    return jsonify({"order": order}), 200


@admin_bp.post("/demo/reset")
@admin_required
def admin_reset_demo_data():
    summary = reset_demo_data(g.db)
    admin_user = get_demo_user(g.db, "admin")
    fresh_token = create_access_token(
        admin_user,
        secret_key=current_app.config["JWT_SECRET_KEY"],
        algorithm=current_app.config["JWT_ALGORITHM"],
        expires_hours=current_app.config["JWT_ACCESS_TOKEN_EXPIRES_HOURS"],
    )
    return (
        jsonify(
            {
                "message": "Demo catalog, orders, and reviews have been reset.",
                "seeded": summary,
                "access_token": fresh_token,
                "user": admin_user.to_dict(),
            }
        ),
        200,
    )
