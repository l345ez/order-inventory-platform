"""Transactional order checkout, fulfillment workflow, and admin KPI analytics service.

Author: Leo Zheng
"""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import secrets

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, selectinload

from app.models import (
    ALLOWED_STATUS_TRANSITIONS,
    Order,
    OrderItem,
    OrderStatus,
    Product,
    Review,
    User,
)
from app.schemas import OrderCreateRequest
from app.utils.exceptions import APIError


def _generate_order_number() -> str:
    now = datetime.now(timezone.utc)
    suffix = secrets.token_hex(2).upper()
    return f"KD-{now.strftime('%y%m%d')}-{suffix}"


def create_order_transactional(
    db: Session,
    user: User,
    payload: OrderCreateRequest,
) -> dict:
    """Create an order and deduct inventory atomically inside a single DB transaction.

    Uses SELECT ... FOR UPDATE row-level locks on PostgreSQL to prevent concurrent
    overselling, sorts product IDs to avoid deadlocks, and rolls back on any stock
    shortfall with HTTP 409 Conflict.
    """
    # Aggregate duplicate product_ids cleanly
    qty_by_product: dict[int, int] = defaultdict(int)
    for line in payload.items:
        qty_by_product[line.product_id] += line.quantity

    sorted_product_ids = sorted(qty_by_product.keys())
    dialect_name = db.bind.dialect.name if db.bind is not None else "sqlite"

    try:
        stmt = select(Product).where(Product.id.in_(sorted_product_ids)).order_by(Product.id)
        if dialect_name != "sqlite":
            stmt = stmt.with_for_update()

        locked_products = {p.id: p for p in db.execute(stmt).scalars().all()}

        # Validate existence, active flag, and sufficient stock before mutating anything
        shortfalls: list[dict] = []
        for product_id in sorted_product_ids:
            requested_qty = qty_by_product[product_id]
            product = locked_products.get(product_id)
            if product is None:
                raise APIError(
                    f"Product #{product_id} does not exist.",
                    status_code=404,
                    code="PRODUCT_NOT_FOUND",
                )
            if not product.is_active:
                raise APIError(
                    f"'{product.name}' is currently unlisted and cannot be ordered.",
                    status_code=400,
                    code="PRODUCT_INACTIVE",
                )
            if product.stock_quantity < requested_qty:
                shortfalls.append(
                    {
                        "product_id": product.id,
                        "product_name": product.name,
                        "requested": requested_qty,
                        "available": product.stock_quantity,
                    }
                )

        if shortfalls:
            first = shortfalls[0]
            raise APIError(
                f"Insufficient stock for '{first['product_name']}' "
                f"(requested {first['requested']}, only {first['available']} available).",
                status_code=409,
                code="INSUFFICIENT_STOCK",
                details={"shortfalls": shortfalls},
            )

        # Deduct stock and construct Order + OrderItems atomically
        total_amount = Decimal("0.00")
        order_items: list[OrderItem] = []

        for product_id in sorted_product_ids:
            product = locked_products[product_id]
            qty = qty_by_product[product_id]
            product.stock_quantity -= qty
            unit_price = Decimal(product.price)
            subtotal = (unit_price * qty).quantize(Decimal("0.01"))
            total_amount += subtotal

            order_items.append(
                OrderItem(
                    product_id=product.id,
                    product_name=product.name,
                    product_sku=product.sku,
                    unit_price=unit_price,
                    quantity=qty,
                    subtotal=subtotal,
                )
            )

        order = Order(
            order_number=_generate_order_number(),
            user_id=user.id,
            status=OrderStatus.PENDING.value,
            total_amount=total_amount,
            shipping_note=payload.shipping_note,
            items=order_items,
        )
        db.add(order)
        db.commit()
    except APIError:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise

    loaded = db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product), selectinload(Order.user))
        .where(Order.id == order.id)
    ).scalar_one()
    return loaded.to_dict(include_customer=True)


def list_user_orders(db: Session, user_id: int) -> list[dict]:
    """List a customer's orders in reverse chronological order with review indicators."""
    orders = list(
        db.execute(
            select(Order)
            .options(selectinload(Order.items).selectinload(OrderItem.product))
            .where(Order.user_id == user_id)
            .order_by(desc(Order.created_at), desc(Order.id))
        ).scalars().all()
    )

    reviewed_product_ids = set(
        db.execute(
            select(Review.product_id).where(Review.user_id == user_id)
        ).scalars().all()
    )

    serialized = []
    for order in orders:
        data = order.to_dict(include_customer=False)
        for item in data["items"]:
            item["has_reviewed"] = item["product_id"] in reviewed_product_ids
        serialized.append(data)
    return serialized


def list_all_orders(db: Session, status_filter: str = "") -> list[dict]:
    """List all orders across all customers for Admin fulfillment dashboard."""
    stmt = (
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product), selectinload(Order.user))
        .order_by(desc(Order.created_at), desc(Order.id))
    )
    cleaned = status_filter.strip()
    if cleaned and cleaned.lower() != "all":
        stmt = stmt.where(Order.status == cleaned)

    orders = list(db.execute(stmt).scalars().all())
    return [order.to_dict(include_customer=True) for order in orders]


def update_order_status(db: Session, order_id: int, new_status: str) -> dict:
    """Advance order fulfillment status along Pending -> Preparing -> Completed."""
    order = db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product), selectinload(Order.user))
        .where(Order.id == order_id)
    ).scalar_one_or_none()
    if order is None:
        raise APIError("Order not found.", status_code=404, code="ORDER_NOT_FOUND")

    if order.status == new_status:
        return order.to_dict(include_customer=True)

    allowed = ALLOWED_STATUS_TRANSITIONS.get(order.status, set())
    if new_status not in allowed:
        raise APIError(
            f"Cannot transition order from '{order.status}' to '{new_status}'.",
            status_code=400,
            code="INVALID_STATUS_TRANSITION",
        )

    order.status = new_status
    db.commit()
    db.refresh(order)
    return order.to_dict(include_customer=True)


def get_admin_dashboard_metrics(db: Session, low_threshold: int = 5) -> dict:
    """Compute live KPI cards and 14-day fulfillment activity heatmap for Admin Dashboard."""
    total_orders = int(db.execute(select(func.count(Order.id))).scalar_one())
    total_revenue_raw = db.execute(select(func.coalesce(func.sum(Order.total_amount), 0))).scalar_one()
    total_revenue = float(Decimal(str(total_revenue_raw)).quantize(Decimal("0.01")))

    pending_orders = int(
        db.execute(
            select(func.count(Order.id)).where(Order.status == OrderStatus.PENDING.value)
        ).scalar_one()
    )
    preparing_orders = int(
        db.execute(
            select(func.count(Order.id)).where(Order.status == OrderStatus.PREPARING.value)
        ).scalar_one()
    )
    completed_orders = int(
        db.execute(
            select(func.count(Order.id)).where(Order.status == OrderStatus.COMPLETED.value)
        ).scalar_one()
    )

    low_stock_count = int(
        db.execute(
            select(func.count(Product.id)).where(
                Product.stock_quantity > 0,
                Product.stock_quantity <= low_threshold,
            )
        ).scalar_one()
    )
    out_of_stock_count = int(
        db.execute(
            select(func.count(Product.id)).where(Product.stock_quantity <= 0)
        ).scalar_one()
    )
    active_products = int(
        db.execute(
            select(func.count(Product.id)).where(Product.is_active.is_(True))
        ).scalar_one()
    )
    total_products = int(db.execute(select(func.count(Product.id))).scalar_one())
    total_units = int(
        db.execute(select(func.coalesce(func.sum(Product.stock_quantity), 0))).scalar_one()
    )

    # Build 14-day activity series for the GitHub-style contribution heatmap
    today = datetime.now(timezone.utc).date()
    start_date = today - timedelta(days=13)
    recent_orders = list(
        db.execute(
            select(Order).where(
                Order.created_at >= datetime.combine(start_date, datetime.min.time(), tzinfo=timezone.utc)
            )
        ).scalars().all()
    )

    daily_counts: dict[str, int] = defaultdict(int)
    daily_revenue: dict[str, float] = defaultdict(float)
    for order in recent_orders:
        day_key = order.created_at.date().isoformat()
        daily_counts[day_key] += 1
        daily_revenue[day_key] += float(order.total_amount)

    activity_14d = []
    for offset in range(14):
        day = start_date + timedelta(days=offset)
        key = day.isoformat()
        count = daily_counts.get(key, 0)
        level = min(4, count) if count > 0 else 0
        activity_14d.append(
            {
                "date": key,
                "label": day.strftime("%b %d"),
                "orders": count,
                "revenue": round(daily_revenue.get(key, 0.0), 2),
                "level": level,
            }
        )

    return {
        "kpis": {
            "total_orders": total_orders,
            "total_revenue": total_revenue,
            "low_stock_alerts": low_stock_count + out_of_stock_count,
            "low_stock_count": low_stock_count,
            "out_of_stock_count": out_of_stock_count,
            "active_products": active_products,
            "total_products": total_products,
            "total_units": total_units,
            "pending_orders": pending_orders,
            "preparing_orders": preparing_orders,
            "completed_orders": completed_orders,
        },
        "activity_14d": activity_14d,
    }
