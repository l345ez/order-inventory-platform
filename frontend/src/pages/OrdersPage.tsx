import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchMyOrders, submitProductReview } from "../api/orders";
import { ReceiptIcon, StarIcon, UserIcon } from "../components/Icons";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import type { Order, OrderStatus } from "../types";

export function renderOrderStatusPill(status: OrderStatus) {
  const cls =
    status === "Completed"
      ? "pill-green"
      : status === "Preparing"
        ? "pill-blue"
        : "pill-amber";
  return (
    <span className={`status-pill ${cls}`}>
      <span className="status-pill-dot" />
      {status}
    </span>
  );
}

export const OrdersPage: React.FC = () => {
  const { user, switchDemoRole } = useAuth();
  const { bumpCatalogRevision } = useCart();
  const { pushToast } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeReviewKey, setActiveReviewKey] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetchMyOrders();
      setOrders(res.orders);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Could not load order history.", "error");
    } finally {
      setLoading(false);
    }
  }, [user, pushToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleOpenReview = (orderId: number, productId: number) => {
    const key = `${orderId}-${productId}`;
    if (activeReviewKey === key) {
      setActiveReviewKey(null);
      return;
    }
    setActiveReviewKey(key);
    setRating(5);
    setComment("");
  };

  const handleSubmitReview = async (orderId: number, productId: number) => {
    if (comment.trim().length < 3) {
      pushToast("Please enter a short review comment (at least 3 characters).", "warning");
      return;
    }
    setSubmittingReview(true);
    try {
      await submitProductReview({
        product_id: productId,
        order_id: orderId,
        rating,
        comment: comment.trim(),
      });
      pushToast("Verified review saved.", "success");
      setActiveReviewKey(null);
      setComment("");
      bumpCatalogRevision();
      await loadOrders();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Could not submit review.", "error");
    } finally {
      setSubmittingReview(false);
    }
  };

  if (!user) {
    return (
      <main className="page-shell">
        <div className="gh-box">
          <div className="empty-state">
            <ReceiptIcon size={28} />
            <h3>Sign in to view your orders &amp; submit reviews</h3>
            <p>
              Use one-click Demo Customer access to immediately inspect seeded historical orders and leave star reviews.
            </p>
            <div style={{ display: "inline-flex", gap: "10px" }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  await switchDemoRole("customer");
                  pushToast("Signed in as Demo Customer (alex_chen).", "success");
                }}
              >
                <UserIcon size={14} />
                One-Click Demo Customer
              </button>
              <Link to="/login" className="btn">
                Sign In / Register
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <div className="orders-header">
        <div>
          <h1>My Orders &amp; Reviews</h1>
          <p>
            Signed in as <span className="mono">{user.username}</span> ({user.email}). Track fulfillment progress and review purchased peripherals.
          </p>
        </div>
        <Link to="/" className="btn">
          Continue Shopping
        </Link>
      </div>

      {loading ? (
        <div className="gh-box">
          <div className="empty-state">
            <p>Loading your orders...</p>
          </div>
        </div>
      ) : orders.length === 0 ? (
        <div className="gh-box">
          <div className="empty-state">
            <ReceiptIcon size={28} />
            <h3>No orders yet</h3>
            <p>Place an order from the storefront to see live status tracking here.</p>
            <Link to="/" className="btn btn-primary">
              Browse Storefront
            </Link>
          </div>
        </div>
      ) : (
        <section className="orders-list">
          {orders.map((order) => (
            <article key={order.id} className="gh-box">
              <div className="gh-box-header">
                <div className="order-meta-group">
                  <span className="order-number-code">#{order.order_number}</span>
                  {renderOrderStatusPill(order.status)}
                  <span className="order-date">
                    {order.created_at
                      ? new Date(order.created_at).toLocaleString(undefined, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : ""}
                  </span>
                </div>
                <span className="mono" style={{ fontSize: "15px", fontWeight: 700 }}>
                  ${order.total_amount.toFixed(2)}
                </span>
              </div>

              <div className="order-items-list">
                {order.items.map((item) => {
                  const reviewKey = `${order.id}-${item.product_id}`;
                  const isEditing = activeReviewKey === reviewKey;

                  return (
                    <div key={item.id}>
                      <div className="order-item-row">
                        <div className="order-item-left">
                          {item.image_url && (
                            <img
                              src={item.image_url}
                              alt={item.product_name}
                              className="order-item-thumb"
                            />
                          )}
                          <div>
                            <div className="order-item-title">{item.product_name}</div>
                            <div className="order-item-sub">
                              {item.product_sku} &middot; {item.quantity} x ${item.unit_price.toFixed(2)}
                            </div>
                          </div>
                        </div>

                        <div className="order-item-actions">
                          <span className="mono" style={{ fontWeight: 600 }}>
                            ${item.subtotal.toFixed(2)}
                          </span>
                          <button
                            type="button"
                            className={`btn btn-sm ${item.has_reviewed ? "" : "btn-accent"}`}
                            onClick={() => handleOpenReview(order.id, item.product_id)}
                          >
                            <StarIcon size={12} filled />
                            {item.has_reviewed ? "Update Review" : "Write Review"}
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="review-editor">
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
                            <span style={{ fontSize: "12px", fontWeight: 600 }}>
                              Rate {item.product_name}
                            </span>
                            <div className="star-picker">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  className={`star-btn ${star <= rating ? "active" : ""}`}
                                  onClick={() => setRating(star)}
                                  aria-label={`Rate ${star} stars`}
                                >
                                  <StarIcon size={13} filled={star <= rating} />
                                </button>
                              ))}
                              <span className="mono" style={{ fontSize: "12px", marginLeft: "6px" }}>
                                {rating}/5
                              </span>
                            </div>
                          </div>

                          <textarea
                            rows={2}
                            className="textarea"
                            placeholder="Share build quality, ergonomics, or desk setup impressions..."
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                          />

                          <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => setActiveReviewKey(null)}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              disabled={submittingReview}
                              onClick={() => handleSubmitReview(order.id, item.product_id)}
                            >
                              {submittingReview ? "Saving..." : "Submit Review"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {order.shipping_note && (
                <div className="order-note-bar">Note: {order.shipping_note}</div>
              )}
            </article>
          ))}
        </section>
      )}
    </main>
  );
};
