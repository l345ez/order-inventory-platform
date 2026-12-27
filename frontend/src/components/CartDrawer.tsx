import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { placeOrder } from "../api/orders";
import { ApiClientError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { CartIcon, CloseIcon, PackageIcon, ShieldIcon } from "./Icons";

export const CartDrawer: React.FC = () => {
  const {
    items,
    drawerOpen,
    totalCount,
    totalPrice,
    closeDrawer,
    updateQuantity,
    removeItem,
    clearCart,
    bumpCatalogRevision,
  } = useCart();
  const { user, switchDemoRole } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [shippingNote, setShippingNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  if (!drawerOpen) return null;

  const executeCheckout = async (ensureCustomerDemo = false) => {
    if (items.length === 0) return;
    setSubmitting(true);
    try {
      if (!user && ensureCustomerDemo) {
        await switchDemoRole("customer");
      }

      const res = await placeOrder({
        items: items.map((line) => ({
          product_id: line.product.id,
          quantity: line.quantity,
        })),
        shipping_note: shippingNote,
      });

      clearCart();
      setShippingNote("");
      bumpCatalogRevision();
      closeDrawer();
      pushToast(
        `Order ${res.order.order_number} placed ($${res.order.total_amount.toFixed(2)}). Stock deducted atomically.`,
        "success"
      );
      navigate("/orders");
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        pushToast(err.message, "error");
        bumpCatalogRevision();
      } else {
        pushToast(err instanceof Error ? err.message : "Checkout failed.", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="drawer-backdrop" onClick={closeDrawer} role="dialog" aria-modal="true" aria-label="Shopping cart">
      <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2>
            <CartIcon size={16} />
            Cart
            <span className="counter-pill">{totalCount}</span>
          </h2>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={closeDrawer}
            aria-label="Close cart drawer"
          >
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="drawer-body">
          {items.length === 0 ? (
            <div className="empty-state">
              <CartIcon size={28} />
              <h3>Your cart is empty</h3>
              <p>Add desktop peripherals from the catalog to test live stock deduction and checkout.</p>
              <button type="button" className="btn" onClick={closeDrawer}>
                Browse Catalog
              </button>
            </div>
          ) : (
            items.map((line) => {
              const atLimit = line.quantity >= line.product.stock_quantity;
              return (
                <div key={line.product.id} className="cart-line">
                  <div className="cart-line-thumb-wrap">
                    {line.product.image_url && !failedImages[line.product.id] ? (
                      <img
                        src={line.product.image_url}
                        alt={line.product.name}
                        className="cart-line-thumb"
                        width={62}
                        height={62}
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [line.product.id]: true }))
                        }
                      />
                    ) : (
                      <PackageIcon size={22} />
                    )}
                  </div>
                  <div>
                    <div className="cart-line-top">
                      <div>
                        <div className="cart-line-name">{line.product.name}</div>
                        <div className="cart-line-sku">
                          {line.product.sku} &middot; Stock: {line.product.stock_quantity}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => removeItem(line.product.id)}
                        aria-label={`Remove ${line.product.name}`}
                      >
                        <CloseIcon size={12} />
                      </button>
                    </div>

                    <div className="cart-line-bottom">
                      <div className="qty-stepper">
                        <button
                          type="button"
                          onClick={() => updateQuantity(line.product.id, -1)}
                          aria-label="Decrease quantity"
                        >
                          -
                        </button>
                        <span>{line.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(line.product.id, 1)}
                          aria-label="Increase quantity"
                          title={atLimit ? "Stock limit reached" : "Increase quantity"}
                        >
                          +
                        </button>
                      </div>
                      <span className="mono" style={{ fontWeight: 600 }}>
                        ${(line.product.price * line.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="drawer-footer">
            <div className="form-field">
              <label htmlFor="shipping-note" className="form-label">
                Delivery Note (optional)
              </label>
              <input
                id="shipping-note"
                type="text"
                className="input"
                placeholder="e.g., Leave with reception desk"
                value={shippingNote}
                onChange={(e) => setShippingNote(e.target.value)}
                maxLength={255}
              />
            </div>

            <div className="drawer-total-row">
              <span style={{ color: "var(--fg-muted)" }}>Order Total</span>
              <span className="drawer-total-price">${totalPrice.toFixed(2)}</span>
            </div>

            {user ? (
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                disabled={submitting}
                onClick={() => executeCheckout(false)}
              >
                {submitting ? "Processing Transaction..." : "Place Order"}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                disabled={submitting}
                onClick={() => executeCheckout(true)}
              >
                {submitting ? "Signing in & Placing Order..." : "Demo Customer & Place Order"}
              </button>
            )}

            <div className="drawer-hint">
              <ShieldIcon size={12} />
              <span>Protected by PostgreSQL row-locked atomic stock transactions.</span>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
