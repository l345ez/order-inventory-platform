import React, { useCallback, useEffect, useState } from "react";
import {
  fetchAdminDashboard,
  fetchAdminOrders,
  fetchAdminProducts,
  resetAdminDemoData,
  updateAdminOrderStatus,
  updateAdminProduct,
} from "../api/admin";
import { ActivityHeatmap } from "../components/ActivityHeatmap";
import {
  AlertIcon,
  PackageIcon,
  PlusIcon,
  ReceiptIcon,
  RefreshIcon,
  ShieldIcon,
} from "../components/Icons";
import { renderStockBadge } from "../components/ProductCard";
import { ProductFormModal } from "../components/ProductFormModal";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import type { AdminDashboardResponse, Order, OrderStatus, Product } from "../types";
import { renderOrderStatusPill } from "./OrdersPage";

interface DraftEdit {
  price: string;
  stock: string;
}

export const AdminDashboardPage: React.FC = () => {
  const { user, switchDemoRole, applySession } = useAuth();
  const { bumpCatalogRevision } = useCart();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<"inventory" | "orders">("inventory");
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [drafts, setDrafts] = useState<Record<number, DraftEdit>>({});
  const [savingProductId, setSavingProductId] = useState<number | null>(null);
  const [orderFilter, setOrderFilter] = useState("All");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (user?.role !== "admin") return;
    setLoading(true);
    try {
      const [dashRes, prodRes, ordRes] = await Promise.all([
        fetchAdminDashboard(),
        fetchAdminProducts(),
        fetchAdminOrders(orderFilter),
      ]);
      setDashboard(dashRes);
      setProducts(prodRes.items);
      setOrders(ordRes.orders);

      const nextDrafts: Record<number, DraftEdit> = {};
      for (const p of prodRes.items) {
        nextDrafts[p.id] = {
          price: p.price.toFixed(2),
          stock: String(p.stock_quantity),
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Failed to load admin console.", "error");
    } finally {
      setLoading(false);
    }
  }, [user, orderFilter, pushToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleSaveRow = async (product: Product) => {
    const draft = drafts[product.id];
    if (!draft) return;

    const nextPrice = Number(draft.price);
    const nextStock = Number(draft.stock);
    if (Number.isNaN(nextPrice) || nextPrice <= 0 || Number.isNaN(nextStock) || nextStock < 0) {
      pushToast("Enter a valid price (> 0) and non-negative stock quantity.", "warning");
      return;
    }

    setSavingProductId(product.id);
    try {
      await updateAdminProduct(product.id, {
        price: nextPrice,
        stock_quantity: Math.floor(nextStock),
      });
      pushToast(`Updated ${product.sku}: $${nextPrice.toFixed(2)} · Stock ${Math.floor(nextStock)}`, "success");
      bumpCatalogRevision();
      await loadAdminData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Update failed.", "error");
    } finally {
      setSavingProductId(null);
    }
  };

  const handleQuickRestock = async (product: Product, delta: number) => {
    setSavingProductId(product.id);
    try {
      const nextStock = product.stock_quantity + delta;
      await updateAdminProduct(product.id, { stock_quantity: nextStock });
      pushToast(`Restocked ${product.sku} (+${delta} -> ${nextStock} units).`, "success");
      bumpCatalogRevision();
      await loadAdminData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Restock failed.", "error");
    } finally {
      setSavingProductId(null);
    }
  };

  const handleToggleActive = async (product: Product) => {
    setSavingProductId(product.id);
    try {
      await updateAdminProduct(product.id, { is_active: !product.is_active });
      pushToast(
        `${product.name} is now ${!product.is_active ? "Listed on Storefront" : "Unlisted"}.`,
        "info"
      );
      bumpCatalogRevision();
      await loadAdminData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Could not toggle status.", "error");
    } finally {
      setSavingProductId(null);
    }
  };

  const handleOrderStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    try {
      await updateAdminOrderStatus(order.id, nextStatus);
      pushToast(`Order #${order.order_number} advanced to ${nextStatus}.`, "success");
      await loadAdminData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Could not update order status.", "error");
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const res = await resetAdminDemoData();
      applySession(res.access_token, res.user);
      bumpCatalogRevision();
      pushToast("Demo catalog, stock levels, and historical orders reset to clean defaults.", "success");
      await loadAdminData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Reset failed.", "error");
    } finally {
      setResetting(false);
    }
  };

  if (user?.role !== "admin") {
    return (
      <main className="page-shell">
        <div className="gh-box">
          <div className="empty-state">
            <ShieldIcon size={30} />
            <h3>Administrator Access Required (403 RBAC Protected)</h3>
            <p>
              Customer JWT tokens are strictly blocked with HTTP 403 Forbidden on all <code>/api/admin/*</code> routes. Switch to the Demo Admin account to inspect KPIs, inventory restocking, and order fulfillment.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                await switchDemoRole("admin");
                pushToast("Switched to Demo Admin (leo_admin).", "success");
              }}
            >
              <ShieldIcon size={14} />
              One-Click Demo Admin
            </button>
          </div>
        </div>
      </main>
    );
  }

  const kpis = dashboard?.kpis;

  return (
    <main className="page-shell">
      <div className="admin-header">
        <div>
          <h1>Merchant Operations Console</h1>
          <p>
            Real-time inventory control, stock alert monitoring, and order fulfillment workflow.
          </p>
        </div>

        <div className="admin-header-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setAddModalOpen(true)}
          >
            <PlusIcon size={14} />
            Add Product
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={resetting}
            onClick={handleResetDemo}
            title="Wipe dirty changes and re-run database seed script"
          >
            <RefreshIcon size={14} />
            {resetting ? "Resetting..." : "Reset Demo Data"}
          </button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <section className="kpi-grid" aria-label="Key performance metrics">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Total Orders</span>
            <ReceiptIcon size={14} />
          </div>
          <div className="kpi-value">{kpis ? kpis.total_orders : "--"}</div>
          <div className="kpi-sub">
            {kpis
              ? `${kpis.pending_orders} Pending · ${kpis.preparing_orders} Preparing · ${kpis.completed_orders} Completed`
              : "Loading breakdown..."}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Total Revenue</span>
            <span className="status-pill pill-green">Settled</span>
          </div>
          <div className="kpi-value kpi-green">
            {kpis ? `$${kpis.total_revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "--"}
          </div>
          <div className="kpi-sub">Aggregated directly from PostgreSQL orders</div>
        </div>

        <div className={`kpi-card ${kpis && kpis.low_stock_alerts > 0 ? "is-alert" : ""}`}>
          <div className="kpi-label">
            <span>Low Stock Alerts</span>
            <AlertIcon size={14} />
          </div>
          <div className="kpi-value kpi-amber">{kpis ? kpis.low_stock_alerts : "--"}</div>
          <div className="kpi-sub">
            {kpis
              ? `${kpis.low_stock_count} Low Stock (<=5) · ${kpis.out_of_stock_count} Out of Stock`
              : "Checking thresholds..."}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Active Catalog</span>
            <PackageIcon size={14} />
          </div>
          <div className="kpi-value">
            {kpis ? `${kpis.active_products}/${kpis.total_products}` : "--"}
          </div>
          <div className="kpi-sub">
            {kpis ? `${kpis.total_units} total units on hand` : "Counting inventory..."}
          </div>
        </div>
      </section>

      {/* GitHub-style 14-day Fulfillment Activity Grid */}
      {dashboard && <ActivityHeatmap days={dashboard.activity_14d} />}

      {/* Admin Sub-tabs */}
      <div className="admin-tabs-bar">
        <div className="underline-nav">
          <button
            type="button"
            className={`underline-nav-item ${tab === "inventory" ? "active" : ""}`}
            onClick={() => setTab("inventory")}
          >
            <PackageIcon size={14} />
            Inventory Management
            <span className="counter-pill">{products.length}</span>
          </button>

          <button
            type="button"
            className={`underline-nav-item ${tab === "orders" ? "active" : ""}`}
            onClick={() => setTab("orders")}
          >
            <ReceiptIcon size={14} />
            Order Fulfillment
            <span className="counter-pill">{orders.length}</span>
          </button>
        </div>

        {tab === "orders" && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px", paddingBottom: "8px" }}>
            <span style={{ fontSize: "12px", color: "var(--fg-muted)" }}>Filter:</span>
            <select
              className="select"
              value={orderFilter}
              onChange={(e) => setOrderFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Preparing">Preparing</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        )}
      </div>

      {tab === "inventory" ? (
        <section className="gh-box">
          <div className="table-wrap">
            <table className="gh-table">
              <thead>
                <tr>
                  <th>Product &amp; SKU</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Unit Price ($)</th>
                  <th>Stock Qty &amp; Restock</th>
                  <th>Visibility</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && products.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", color: "var(--fg-muted)", padding: "28px" }}>
                      Loading inventory...
                    </td>
                  </tr>
                ) : (
                  products.map((product) => {
                    const draft = drafts[product.id] || {
                      price: product.price.toFixed(2),
                      stock: String(product.stock_quantity),
                    };
                    const isDirty =
                      Number(draft.price) !== product.price ||
                      Number(draft.stock) !== product.stock_quantity;
                    const busy = savingProductId === product.id;

                    return (
                      <tr key={product.id}>
                        <td>
                          <div className="table-product-cell">
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="table-thumb"
                            />
                            <div>
                              <div style={{ fontWeight: 600 }}>{product.name}</div>
                              <div className="mono" style={{ fontSize: "11px", color: "var(--fg-muted)" }}>
                                {product.sku}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td style={{ color: "var(--fg-muted)" }}>{product.category}</td>

                        <td>{renderStockBadge(product)}</td>

                        <td>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            className="input inline-num-input"
                            value={draft.price}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [product.id]: { ...draft, price: e.target.value },
                              }))
                            }
                            aria-label={`Price for ${product.sku}`}
                          />
                        </td>

                        <td>
                          <div className="stock-edit-group">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              className="input inline-num-input"
                              style={{ width: "68px" }}
                              value={draft.stock}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [product.id]: { ...draft, stock: e.target.value },
                                }))
                              }
                              aria-label={`Stock for ${product.sku}`}
                            />
                            <button
                              type="button"
                              className="btn btn-sm"
                              disabled={busy}
                              onClick={() => handleQuickRestock(product, 10)}
                              title="Quick restock +10 units"
                            >
                              +10
                            </button>
                          </div>
                        </td>

                        <td>
                          <button
                            type="button"
                            className={`btn btn-sm ${product.is_active ? "btn-accent" : ""}`}
                            disabled={busy}
                            onClick={() => handleToggleActive(product)}
                          >
                            {product.is_active ? "Listed" : "Unlisted"}
                          </button>
                        </td>

                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${isDirty ? "btn-primary" : ""}`}
                            disabled={busy || !isDirty}
                            onClick={() => handleSaveRow(product)}
                          >
                            {busy ? "Saving..." : "Save"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="gh-box">
          <div className="table-wrap">
            <table className="gh-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Placed</th>
                  <th>Status</th>
                  <th>Fulfillment Transition</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", color: "var(--fg-muted)", padding: "28px" }}>
                      No orders match this status filter.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => (
                    <tr key={order.id}>
                      <td className="mono" style={{ fontWeight: 600 }}>
                        #{order.order_number}
                      </td>
                      <td>
                        <div className="mono" style={{ fontSize: "12px", fontWeight: 600 }}>
                          {order.customer?.username || `user_${order.user_id}`}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--fg-muted)" }}>
                          {order.customer?.email || ""}
                        </div>
                      </td>
                      <td>
                        <div className="order-lines-compact">
                          {order.items.map((item) => (
                            <span key={item.id}>
                              <strong>{item.quantity}x</strong> {item.product_name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        ${order.total_amount.toFixed(2)}
                      </td>
                      <td style={{ fontSize: "12px", color: "var(--fg-muted)", whiteSpace: "nowrap" }}>
                        {order.created_at
                          ? new Date(order.created_at).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : ""}
                      </td>
                      <td>{renderOrderStatusPill(order.status)}</td>
                      <td>
                        <select
                          className="select"
                          value={order.status}
                          disabled={order.status === "Completed"}
                          onChange={(e) =>
                            handleOrderStatusChange(order, e.target.value as OrderStatus)
                          }
                          aria-label={`Update status for ${order.order_number}`}
                        >
                          <option value="Pending" disabled={order.status !== "Pending"}>
                            Pending
                          </option>
                          <option value="Preparing" disabled={order.status === "Completed"}>
                            Preparing
                          </option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ProductFormModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onCreated={async (created) => {
          pushToast(`Created ${created.sku} (${created.name}).`, "success");
          bumpCatalogRevision();
          await loadAdminData();
        }}
      />
    </main>
  );
};
