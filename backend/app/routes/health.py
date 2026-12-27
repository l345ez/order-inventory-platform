"""Health check & interactive OpenAPI / Swagger documentation routes.

Author: Leo Zheng
"""

from __future__ import annotations

from flask import Blueprint, Response, g, jsonify
from sqlalchemy import text

health_bp = Blueprint("health", __name__)


def build_openapi_spec() -> dict:
    """Return OpenAPI 3.0.3 specification covering all KeyDesk API endpoints."""
    return {
        "openapi": "3.0.3",
        "info": {
            "title": "KeyDesk — Retail Order & Inventory Management API",
            "version": "1.0.0",
            "description": (
                "REST API powering KeyDesk, a full-stack retail order & inventory management "
                "platform built by Leo Zheng with Flask, SQLAlchemy ORM, PostgreSQL, bcrypt, and JWT RBAC."
            ),
            "contact": {"name": "Leo Zheng"},
        },
        "servers": [{"url": "/", "description": "Current Server"}],
        "components": {
            "securitySchemes": {
                "BearerAuth": {
                    "type": "http",
                    "scheme": "bearer",
                    "bearerFormat": "JWT",
                }
            }
        },
        "paths": {
            "/api/health": {
                "get": {
                    "tags": ["System"],
                    "summary": "Health & database connectivity check",
                    "responses": {"200": {"description": "Service and database healthy"}},
                }
            },
            "/api/auth/register": {
                "post": {
                    "tags": ["Authentication"],
                    "summary": "Register a new Customer account (bcrypt hashed)",
                    "responses": {
                        "201": {"description": "Account created with JWT token"},
                        "409": {"description": "Username or email already exists"},
                    },
                }
            },
            "/api/auth/login": {
                "post": {
                    "tags": ["Authentication"],
                    "summary": "Authenticate with username/email and password",
                    "responses": {
                        "200": {"description": "JWT access token issued"},
                        "401": {"description": "Invalid credentials"},
                    },
                }
            },
            "/api/auth/demo-login": {
                "post": {
                    "tags": ["Authentication"],
                    "summary": "One-click demo sign-in as Customer or Admin",
                    "responses": {"200": {"description": "Demo JWT issued"}},
                }
            },
            "/api/auth/me": {
                "get": {
                    "tags": ["Authentication"],
                    "summary": "Return currently authenticated user profile",
                    "security": [{"BearerAuth": []}],
                    "responses": {"200": {"description": "Current user object"}},
                }
            },
            "/api/products": {
                "get": {
                    "tags": ["Catalog"],
                    "summary": "List active products with search, category filter, sort, and pagination",
                    "parameters": [
                        {"name": "search", "in": "query", "schema": {"type": "string"}},
                        {"name": "category", "in": "query", "schema": {"type": "string"}},
                        {"name": "sort", "in": "query", "schema": {"type": "string"}},
                        {"name": "page", "in": "query", "schema": {"type": "integer", "default": 1}},
                        {"name": "per_page", "in": "query", "schema": {"type": "integer", "default": 12}},
                    ],
                    "responses": {"200": {"description": "Paginated product catalog"}},
                }
            },
            "/api/products/{product_id}": {
                "get": {
                    "tags": ["Catalog"],
                    "summary": "Get product details and verified customer reviews",
                    "parameters": [
                        {"name": "product_id", "in": "path", "required": True, "schema": {"type": "integer"}}
                    ],
                    "responses": {
                        "200": {"description": "Product details + reviews"},
                        "404": {"description": "Product not found"},
                    },
                }
            },
            "/api/orders": {
                "post": {
                    "tags": ["Orders"],
                    "summary": "Place an order with transactional stock deduction (SELECT ... FOR UPDATE)",
                    "security": [{"BearerAuth": []}],
                    "responses": {
                        "201": {"description": "Order placed & inventory deducted atomically"},
                        "409": {"description": "Insufficient stock — transaction rolled back"},
                    },
                }
            },
            "/api/orders/me": {
                "get": {
                    "tags": ["Orders"],
                    "summary": "List authenticated customer's order history",
                    "security": [{"BearerAuth": []}],
                    "responses": {"200": {"description": "Customer order list"}},
                }
            },
            "/api/reviews": {
                "post": {
                    "tags": ["Reviews"],
                    "summary": "Submit or update a verified-purchase product review",
                    "security": [{"BearerAuth": []}],
                    "responses": {
                        "201": {"description": "Review created"},
                        "403": {"description": "Purchase required before reviewing"},
                    },
                }
            },
            "/api/admin/dashboard": {
                "get": {
                    "tags": ["Admin"],
                    "summary": "Admin KPI summary (Total Orders, Revenue, Low Stock Alerts, 14-day activity)",
                    "security": [{"BearerAuth": []}],
                    "responses": {
                        "200": {"description": "KPI metrics"},
                        "403": {"description": "Admin role required"},
                    },
                }
            },
            "/api/admin/products": {
                "get": {
                    "tags": ["Admin"],
                    "summary": "List all products including inactive items",
                    "security": [{"BearerAuth": []}],
                    "responses": {"200": {"description": "Full inventory table"}},
                },
                "post": {
                    "tags": ["Admin"],
                    "summary": "Create a new product SKU",
                    "security": [{"BearerAuth": []}],
                    "responses": {
                        "201": {"description": "Product created"},
                        "403": {"description": "Admin role required"},
                    },
                },
            },
            "/api/admin/products/{product_id}": {
                "patch": {
                    "tags": ["Admin"],
                    "summary": "Update product price, restock quantity, or active status",
                    "security": [{"BearerAuth": []}],
                    "parameters": [
                        {"name": "product_id", "in": "path", "required": True, "schema": {"type": "integer"}}
                    ],
                    "responses": {"200": {"description": "Product updated"}},
                }
            },
            "/api/admin/orders": {
                "get": {
                    "tags": ["Admin"],
                    "summary": "List all customer orders for fulfillment",
                    "security": [{"BearerAuth": []}],
                    "responses": {"200": {"description": "All orders in reverse chronological order"}},
                }
            },
            "/api/admin/orders/{order_id}/status": {
                "patch": {
                    "tags": ["Admin"],
                    "summary": "Advance order fulfillment status (Pending -> Preparing -> Completed)",
                    "security": [{"BearerAuth": []}],
                    "parameters": [
                        {"name": "order_id", "in": "path", "required": True, "schema": {"type": "integer"}}
                    ],
                    "responses": {"200": {"description": "Order status updated"}},
                }
            },
            "/api/admin/demo/reset": {
                "post": {
                    "tags": ["Admin"],
                    "summary": "Wipe demo database state and re-run seed.py cleanly",
                    "security": [{"BearerAuth": []}],
                    "responses": {"200": {"description": "Demo dataset reset"}},
                }
            },
        },
    }


@health_bp.get("/api/health")
def health_check():
    g.db.execute(text("SELECT 1"))
    return jsonify({"status": "ok", "service": "keydesk-api", "database": "connected"}), 200


@health_bp.get("/api/openapi.json")
def openapi_json():
    return jsonify(build_openapi_spec()), 200


@health_bp.get("/api/docs")
def swagger_ui():
    html = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>KeyDesk API Documentation</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui.css" />
  <style>
    body { margin: 0; background: #0d1117; color: #f0f6fc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .kd-topbar { background: #010409; border-bottom: 1px solid #3d444d; padding: 14px 24px; display: flex; align-items: center; justify-content: space-between; }
    .kd-topbar strong { color: #f0f6fc; font-size: 15px; }
    .kd-topbar span { color: #9198a1; font-size: 13px; font-family: ui-monospace, Consolas, monospace; }
    .swagger-ui { max-width: 1180px; margin: 0 auto; padding: 16px 24px 48px; }
    .swagger-ui .topbar { display: none; }
    .swagger-ui .info .title, .swagger-ui .opblock-tag, .swagger-ui .opblock-summary-description, .swagger-ui .opblock-summary-path { color: #f0f6fc !important; }
    .swagger-ui .info p, .swagger-ui .info li, .swagger-ui table thead tr th, .swagger-ui .parameter__name, .swagger-ui .response-col_status, .swagger-ui .response-col_description { color: #c9d1d9 !important; }
    .swagger-ui .scheme-container { background: #151b23; border: 1px solid #3d444d; border-radius: 6px; box-shadow: none; }
    .swagger-ui .opblock { border-radius: 6px; border: 1px solid #3d444d; background: #151b23; }
    .swagger-ui .opblock .opblock-section-header { background: #0d1117; }
    .swagger-ui .btn { border-radius: 6px; }
  </style>
</head>
<body>
  <div class="kd-topbar">
    <strong>KeyDesk &middot; Retail Order &amp; Inventory API</strong>
    <span>OpenAPI 3.0.3 &middot; /api/openapi.json</span>
  </div>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script>
  <script>
    window.ui = SwaggerUIBundle({
      url: "/api/openapi.json",
      dom_id: "#swagger-ui",
      deepLinking: true,
      defaultModelsExpandDepth: -1
    });
  </script>
</body>
</html>"""
    return Response(html, mimetype="text/html")
