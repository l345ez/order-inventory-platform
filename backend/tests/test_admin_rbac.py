"""Role-Based Access Control (403 Forbidden) and Admin workflow tests.

Author: Leo Zheng
"""

from __future__ import annotations

from tests.conftest import auth_headers


def test_customer_cannot_access_any_admin_endpoint(client, customer_token):
    headers = auth_headers(customer_token)

    assert client.get("/api/admin/dashboard", headers=headers).status_code == 403
    assert client.get("/api/admin/products", headers=headers).status_code == 403
    assert (
        client.post(
            "/api/admin/products",
            headers=headers,
            json={
                "sku": "SKU-TEST-999",
                "name": "Unauthorized Item",
                "category": "Keyboards",
                "price": 50.0,
                "stock_quantity": 10,
            },
        ).status_code
        == 403
    )
    assert client.patch("/api/admin/products/1", headers=headers, json={"stock_quantity": 99}).status_code == 403
    assert client.get("/api/admin/orders", headers=headers).status_code == 403
    assert client.patch("/api/admin/orders/1/status", headers=headers, json={"status": "Completed"}).status_code == 403
    assert client.post("/api/admin/demo/reset", headers=headers).status_code == 403


def test_admin_can_create_restock_toggle_product_and_advance_orders(client, admin_token):
    headers = auth_headers(admin_token)

    # 1. Create a new SKU
    create_resp = client.post(
        "/api/admin/products",
        headers=headers,
        json={
            "sku": "SKU-KB-999",
            "name": "KeyDesk Wrist Rest Walnut",
            "category": "Desk & Lighting",
            "description": "Solid CNC-milled walnut ergonomic wrist rest.",
            "price": 45.0,
            "stock_quantity": 12,
        },
    )
    assert create_resp.status_code == 201
    created_id = create_resp.get_json()["product"]["id"]

    # 2. Restock and unlist
    patch_resp = client.patch(
        f"/api/admin/products/{created_id}",
        headers=headers,
        json={"stock_quantity": 30, "is_active": False},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.get_json()["product"]["stock_quantity"] == 30
    assert patch_resp.get_json()["product"]["is_active"] is False

    # Unlisted item must not appear in public storefront
    public_skus = {p["sku"] for p in client.get("/api/products?per_page=50").get_json()["items"]}
    assert "SKU-KB-999" not in public_skus

    # 3. Advance a Pending order -> Preparing -> Completed
    orders = client.get("/api/admin/orders", headers=headers).get_json()["orders"]
    pending_order = next(o for o in orders if o["status"] == "Pending")

    prep_resp = client.patch(
        f"/api/admin/orders/{pending_order['id']}/status",
        headers=headers,
        json={"status": "Preparing"},
    )
    assert prep_resp.status_code == 200
    assert prep_resp.get_json()["order"]["status"] == "Preparing"

    done_resp = client.patch(
        f"/api/admin/orders/{pending_order['id']}/status",
        headers=headers,
        json={"status": "Completed"},
    )
    assert done_resp.status_code == 200
    assert done_resp.get_json()["order"]["status"] == "Completed"

    # Backward transition Completed -> Pending must be rejected
    invalid_resp = client.patch(
        f"/api/admin/orders/{pending_order['id']}/status",
        headers=headers,
        json={"status": "Pending"},
    )
    assert invalid_resp.status_code == 400


def test_admin_reset_demo_data_restores_clean_seed_state(client, admin_token):
    headers = auth_headers(admin_token)

    # Mutate stock first
    products = client.get("/api/admin/products", headers=headers).get_json()["items"]
    target = next(p for p in products if p["sku"] == "SKU-KB-060")
    client.patch(f"/api/admin/products/{target['id']}", headers=headers, json={"stock_quantity": 99})

    # Trigger Reset Demo Data
    reset_resp = client.post("/api/admin/demo/reset", headers=headers)
    assert reset_resp.status_code == 200
    assert reset_resp.get_json()["seeded"]["products"] == 15

    # Re-fetch fresh admin token since users table was re-seeded
    fresh_admin = client.post("/api/auth/demo-login", json={"role": "admin"}).get_json()["access_token"]
    refreshed = client.get("/api/admin/products", headers=auth_headers(fresh_admin)).get_json()["items"]
    restored = next(p for p in refreshed if p["sku"] == "SKU-KB-060")
    assert restored["stock_quantity"] == 2
