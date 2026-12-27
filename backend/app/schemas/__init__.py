"""Schema exports."""

from app.schemas.auth import DemoLoginRequest, LoginRequest, RegisterRequest
from app.schemas.order import (
    OrderCreateRequest,
    OrderItemInput,
    OrderStatusUpdateRequest,
    ReviewCreateRequest,
)
from app.schemas.product import ProductCreateRequest, ProductUpdateRequest

__all__ = [
    "DemoLoginRequest",
    "LoginRequest",
    "OrderCreateRequest",
    "OrderItemInput",
    "OrderStatusUpdateRequest",
    "ProductCreateRequest",
    "ProductUpdateRequest",
    "RegisterRequest",
    "ReviewCreateRequest",
]
