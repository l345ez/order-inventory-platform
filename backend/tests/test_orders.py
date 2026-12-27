"""Transactional order placement & oversell prevention tests.

Author: Leo Zheng
"""

from __future__ import annotations

from tests.conftest import auth_headers


def _find_product_by_sku(client, sku: str) -> dict:
    resp = client.get("/api/products?per_page=50")
    assert resp.status_code == 200
    for item in resp.get_json()["items"]:
        if item["sku"] == sku:
            return item
    raise AssertionError(f"SKU {sku} not found in seeded catalog")


def test_place_order_deducts_inventory_atomically(client, customer_token):
    k75 = _find_product_by_sku(client, "SKU-KB-075")
    initial_stock = k75["stock_quantity"]

    resp = client.post(
        "/api/orders",
        headers=auth_headers(customer_token),
        json={
            "items": [{"product_id": k75["id"], "quantity": 2}],
            "shipping_note": "Leave at front desk",
        },
    )
    assert resp.status_code == 201
    order = resp.get_json()["order"]
    assert order["status"] == "Pending"
    assert order["total_amount"] == round(k75["price"] * 2, 2)

    updated = _find_product_by_sku(client, "SKU-KB-075")
    assert updated["stock_quantity"] == initial_stock - 2


def test_insufficient_stock_rejects_order_with_409_and_rolls_back(client, customer_token):
    normal_item = _find_product_by_sku(client, "SKU-KB-075")
    low_stock_bait = _find_product_by_sku(client, "SKU-KB-060")
    assert low_stock_bait["stock_quantity"] == 2

    initial_normal_stock = normal_item["stock_quantity"]

    # Attempt to buy 1 normal item + 3 of the low-stock item (only 2 available)
    resp = client.post(
        "/api/orders",
        headers=auth_headers(customer_token),
        json={
            "items": [
                {"product_id": normal_item["id"], "quantity": 1},
                {"product_id": low_stock_bait["id"], "quantity": 3},
            ]
        },
    )
    assert resp.status_code == 409
    assert resp.get_json()["error"]["code"] == "INSUFFICIENT_STOCK"

    # Verify full transaction rollback: neither product had stock deducted
    assert _find_product_by_sku(client, "SKU-KB-075")["stock_quantity"] == initial_normal_stock
    assert _find_product_by_sku(client, "SKU-KB-060")["stock_quantity"] == 2


def test_buying_last_two_units_transitions_item_to_out_of_stock(client, customer_token):
    bait = _find_product_by_sku(client, "SKU-HB-030")
    assert bait["stock_quantity"] == 2

    buy_resp = client.post(
        "/api/orders",
        headers=auth_headers(customer_token),
        json={"items": [{"product_id": bait["id"], "quantity": 2}]},
    )
    assert buy_resp.status_code == 201

    after = _find_product_by_sku(client, "SKU-HB-030")
    assert after["stock_quantity"] == 0
    assert after["stock_status"] == "out_of_stock"

    # Subsequent purchase must be rejected with 409
    second_resp = client.post(
        "/api/orders",
        headers=auth_headers(customer_token),
        json={"items": [{"product_id": bait["id"], "quantity": 1}]},
    )
    assert second_resp.status_code == 409


def test_out_of_stock_seeded_item_cannot_be_ordered(client, customer_token):
    oos = _find_product_by_sku(client, "SKU-DK-120")
    assert oos["stock_quantity"] == 0

    resp = client.post(
        "/api/orders",
        headers=auth_headers(customer_token),
        json={"items": [{"product_id": oos["id"], "quantity": 1}]},
    )
    assert resp.status_code == 409
