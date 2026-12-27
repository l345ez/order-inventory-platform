"""Product review routes.

Author: Leo Zheng
"""

from __future__ import annotations

from flask import Blueprint, g, jsonify, request

from app.schemas import ReviewCreateRequest
from app.services.review_service import create_or_update_review, list_product_reviews
from app.utils.auth_decorators import jwt_required

reviews_bp = Blueprint("reviews", __name__, url_prefix="/api")


@reviews_bp.get("/products/<int:product_id>/reviews")
def product_reviews(product_id: int):
    reviews = list_product_reviews(g.db, product_id)
    return jsonify({"reviews": reviews}), 200


@reviews_bp.post("/reviews")
@jwt_required
def submit_review():
    payload = ReviewCreateRequest.model_validate(request.get_json(silent=True) or {})
    review, created = create_or_update_review(g.db, g.current_user, payload)
    return jsonify({"review": review, "created": created}), 201 if created else 200
