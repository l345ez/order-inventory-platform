"""Public storefront catalog routes.

Author: Leo Zheng
"""

from __future__ import annotations

from flask import Blueprint, current_app, g, jsonify, request

from app.services.product_service import get_product_detail, list_catalog_products

products_bp = Blueprint("products", __name__, url_prefix="/api/products")


@products_bp.get("")
def get_products():
    search = request.args.get("search", "")
    category = request.args.get("category", "")
    sort = request.args.get("sort", "featured")
    page = request.args.get("page", default=1, type=int) or 1
    per_page = request.args.get("per_page", default=12, type=int) or 12

    result = list_catalog_products(
        g.db,
        search=search,
        category=category,
        sort=sort,
        page=page,
        per_page=per_page,
        include_inactive=False,
        low_threshold=current_app.config["LOW_STOCK_THRESHOLD"],
    )
    return jsonify(result), 200


@products_bp.get("/<int:product_id>")
def get_product(product_id: int):
    product = get_product_detail(
        g.db,
        product_id,
        include_inactive=False,
        low_threshold=current_app.config["LOW_STOCK_THRESHOLD"],
    )
    return jsonify({"product": product}), 200
