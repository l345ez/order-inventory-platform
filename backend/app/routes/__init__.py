"""Blueprint registration exports."""

from app.routes.admin import admin_bp
from app.routes.auth import auth_bp
from app.routes.health import health_bp
from app.routes.orders import orders_bp
from app.routes.products import products_bp
from app.routes.reviews import reviews_bp

ALL_BLUEPRINTS = [
    health_bp,
    auth_bp,
    products_bp,
    orders_bp,
    reviews_bp,
    admin_bp,
]

__all__ = ["ALL_BLUEPRINTS"]
