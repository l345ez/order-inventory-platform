"""Product catalog and inventory management service.

Author: Leo Zheng
"""

from __future__ import annotations

import math
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session

from app.models import Product, Review
from app.schemas import ProductCreateRequest, ProductUpdateRequest
from app.utils.exceptions import APIError


def _fetch_rating_map(db: Session, product_ids: list[int]) -> dict[int, tuple[float | None, int]]:
    if not product_ids:
        return {}
    rows = db.execute(
        select(
            Review.product_id,
            func.avg(Review.rating),
            func.count(Review.id),
        )
        .where(Review.product_id.in_(product_ids))
        .group_by(Review.product_id)
    ).all()
    return {
        int(row[0]): (float(row[1]) if row[1] is not None else None, int(row[2]))
        for row in rows
    }


def list_catalog_products(
    db: Session,
    *,
    search: str = "",
    category: str = "",
    sort: str = "featured",
    page: int = 1,
    per_page: int = 12,
    include_inactive: bool = False,
    low_threshold: int = 5,
) -> dict:
    """Query paginated products with real-time stock, search, category filter, and ratings."""
    page = max(1, page)
    per_page = max(1, min(per_page, 50))

    stmt = select(Product)
    count_stmt = select(func.count(Product.id))

    if not include_inactive:
        stmt = stmt.where(Product.is_active.is_(True))
        count_stmt = count_stmt.where(Product.is_active.is_(True))

    cleaned_category = category.strip()
    if cleaned_category and cleaned_category.lower() != "all":
        stmt = stmt.where(Product.category == cleaned_category)
        count_stmt = count_stmt.where(Product.category == cleaned_category)

    cleaned_search = search.strip()
    if cleaned_search:
        pattern = f"%{cleaned_search}%"
        search_clause = or_(
            Product.name.ilike(pattern),
            Product.sku.ilike(pattern),
            Product.description.ilike(pattern),
            Product.category.ilike(pattern),
        )
        stmt = stmt.where(search_clause)
        count_stmt = count_stmt.where(search_clause)

    order_clauses = {
        "price_asc": (asc(Product.price), asc(Product.id)),
        "price_desc": (desc(Product.price), asc(Product.id)),
        "stock_asc": (asc(Product.stock_quantity), asc(Product.id)),
        "stock_desc": (desc(Product.stock_quantity), asc(Product.id)),
        "newest": (desc(Product.created_at), desc(Product.id)),
        "featured": (asc(Product.id),),
    }
    stmt = stmt.order_by(*order_clauses.get(sort, order_clauses["featured"]))

    total = int(db.execute(count_stmt).scalar_one())
    products = list(
        db.execute(stmt.offset((page - 1) * per_page).limit(per_page)).scalars().all()
    )

    rating_map = _fetch_rating_map(db, [p.id for p in products])
    items = []
    for product in products:
        avg_rating, review_count = rating_map.get(product.id, (None, 0))
        items.append(
            product.to_dict(
                avg_rating=avg_rating,
                review_count=review_count,
                low_threshold=low_threshold,
            )
        )

    # Category counts across all visible products (ignoring active category filter)
    cat_stmt = select(Product.category, func.count(Product.id)).group_by(Product.category)
    if not include_inactive:
        cat_stmt = cat_stmt.where(Product.is_active.is_(True))
    category_counts = [
        {"name": row[0], "count": int(row[1])}
        for row in db.execute(cat_stmt.order_by(asc(Product.category))).all()
    ]

    return {
        "items": items,
        "categories": category_counts,
        "pagination": {
            "page": page,
            "per_page": per_page,
            "total": total,
            "total_pages": max(1, math.ceil(total / per_page)) if total else 1,
        },
    }


def get_product_detail(
    db: Session,
    product_id: int,
    *,
    include_inactive: bool = False,
    low_threshold: int = 5,
) -> dict:
    """Fetch a single product along with its customer reviews."""
    product = db.get(Product, product_id)
    if product is None or (not include_inactive and not product.is_active):
        raise APIError("Product not found.", status_code=404, code="PRODUCT_NOT_FOUND")

    reviews = list(
        db.execute(
            select(Review)
            .where(Review.product_id == product.id)
            .order_by(desc(Review.created_at))
        ).scalars().all()
    )
    avg_rating = (
        sum(r.rating for r in reviews) / len(reviews) if reviews else None
    )
    data = product.to_dict(
        avg_rating=avg_rating,
        review_count=len(reviews),
        low_threshold=low_threshold,
    )
    data["reviews"] = [r.to_dict() for r in reviews]
    return data


def create_product(db: Session, payload: ProductCreateRequest, low_threshold: int = 5) -> dict:
    """Create a new product SKU (Admin only)."""
    existing = db.execute(
        select(Product).where(Product.sku.ilike(payload.sku))
    ).scalar_one_or_none()
    if existing is not None:
        raise APIError(
            f"SKU '{payload.sku}' already exists.",
            status_code=409,
            code="DUPLICATE_SKU",
        )

    product = Product(
        sku=payload.sku.upper(),
        name=payload.name,
        category=payload.category,
        description=payload.description,
        price=payload.price,
        stock_quantity=payload.stock_quantity,
        image_url=payload.image_url or "/images/products/k75-keyboard.jpg",
        is_active=payload.is_active,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product.to_dict(low_threshold=low_threshold)


def update_product(
    db: Session,
    product_id: int,
    payload: ProductUpdateRequest,
    low_threshold: int = 5,
) -> dict:
    """Update product fields, pricing, stock levels, or active status (Admin only)."""
    product = db.get(Product, product_id)
    if product is None:
        raise APIError("Product not found.", status_code=404, code="PRODUCT_NOT_FOUND")

    updates = payload.model_dump(exclude_unset=True)
    if "sku" in updates and updates["sku"] is not None:
        new_sku = updates["sku"].upper()
        conflict = db.execute(
            select(Product).where(Product.sku.ilike(new_sku), Product.id != product_id)
        ).scalar_one_or_none()
        if conflict is not None:
            raise APIError(
                f"SKU '{new_sku}' is already used by another product.",
                status_code=409,
                code="DUPLICATE_SKU",
            )
        updates["sku"] = new_sku

    for field, value in updates.items():
        setattr(product, field, value)

    db.commit()
    db.refresh(product)
    rating_map = _fetch_rating_map(db, [product.id])
    avg_rating, review_count = rating_map.get(product.id, (None, 0))
    return product.to_dict(
        avg_rating=avg_rating,
        review_count=review_count,
        low_threshold=low_threshold,
    )
