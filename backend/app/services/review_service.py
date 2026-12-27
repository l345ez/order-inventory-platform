"""Product review service.

Author: Leo Zheng
"""

from __future__ import annotations

from sqlalchemy import desc, select
from sqlalchemy.orm import Session, selectinload

from app.models import Order, OrderItem, Product, Review, User
from app.schemas import ReviewCreateRequest
from app.utils.exceptions import APIError


def list_product_reviews(db: Session, product_id: int) -> list[dict]:
    """List reviews for a product in reverse chronological order."""
    product = db.get(Product, product_id)
    if product is None:
        raise APIError("Product not found.", status_code=404, code="PRODUCT_NOT_FOUND")

    reviews = list(
        db.execute(
            select(Review)
            .options(selectinload(Review.user), selectinload(Review.product))
            .where(Review.product_id == product_id)
            .order_by(desc(Review.created_at))
        ).scalars().all()
    )
    return [r.to_dict() for r in reviews]


def create_or_update_review(
    db: Session,
    user: User,
    payload: ReviewCreateRequest,
) -> tuple[dict, bool]:
    """Submit a verified-purchase review (creates or updates the user's review for a product)."""
    product = db.get(Product, payload.product_id)
    if product is None:
        raise APIError("Product not found.", status_code=404, code="PRODUCT_NOT_FOUND")

    purchased_order_id = db.execute(
        select(Order.id)
        .join(OrderItem, OrderItem.order_id == Order.id)
        .where(Order.user_id == user.id, OrderItem.product_id == payload.product_id)
        .order_by(desc(Order.created_at))
        .limit(1)
    ).scalar_one_or_none()

    if purchased_order_id is None:
        raise APIError(
            "You can only review products you have previously ordered.",
            status_code=403,
            code="PURCHASE_REQUIRED",
        )

    existing = db.execute(
        select(Review).where(
            Review.user_id == user.id,
            Review.product_id == payload.product_id,
        )
    ).scalar_one_or_none()

    if existing is not None:
        existing.rating = payload.rating
        existing.comment = payload.comment
        existing.order_id = payload.order_id or purchased_order_id
        db.commit()
        db.refresh(existing)
        return existing.to_dict(), False

    review = Review(
        user_id=user.id,
        product_id=payload.product_id,
        order_id=payload.order_id or purchased_order_id,
        rating=payload.rating,
        comment=payload.comment,
    )
    db.add(review)
    db.commit()
    db.refresh(review)

    loaded = db.execute(
        select(Review)
        .options(selectinload(Review.user), selectinload(Review.product))
        .where(Review.id == review.id)
    ).scalar_one()
    return loaded.to_dict(), True
