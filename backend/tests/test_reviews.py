"""Product catalog pagination and verified-purchase review tests.

Author: Leo Zheng
"""

from __future__ import annotations

from tests.conftest import auth_headers


def test_catalog_search_category_filter_and_pagination(client):
    resp = client.get("/api/products?category=Keyboards&page=1&per_page=3")
    assert resp.status_code == 200
    data = resp.get_json()
    assert len(data["items"]) == 3
    assert all(p["category"] == "Keyboards" for p in data["items"])
    assert data["pagination"]["total"] == 5
    assert data["pagination"]["total_pages"] == 2

    search_resp = client.get("/api/products?search=TrackSphere")
    assert search_resp.status_code == 200
    assert len(search_resp.get_json()["items"]) == 1


def test_verified_purchase_review_flow(client, customer_token):
    headers = auth_headers(customer_token)

    # Demo customer has NOT ordered SKU-AU-045 yet -> 403 PURCHASE_REQUIRED
    products = client.get("/api/products?per_page=50").get_json()["items"]
    unpurchased = next(p for p in products if p["sku"] == "SKU-AU-045")
    denied = client.post(
        "/api/reviews",
        headers=headers,
        json={"product_id": unpurchased["id"], "rating": 5, "comment": "Looks great!"},
    )
    assert denied.status_code == 403

    # Place an order for it, then submit a review -> 201 Created
    order_resp = client.post(
        "/api/orders",
        headers=headers,
        json={"items": [{"product_id": unpurchased["id"], "quantity": 1}]},
    )
    assert order_resp.status_code == 201

    review_resp = client.post(
        "/api/reviews",
        headers=headers,
        json={
            "product_id": unpurchased["id"],
            "order_id": order_resp.get_json()["order"]["id"],
            "rating": 5,
            "comment": "Ultra-clean soundstage and zero noise floor.",
        },
    )
    assert review_resp.status_code == 201
    assert review_resp.get_json()["review"]["rating"] == 5
