import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import {
  CartIcon,
  KeyDeskMark,
  PackageIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldIcon,
  UserIcon,
} from "./Icons";

interface NavbarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  totalCatalogProducts: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  searchQuery,
  onSearchChange,
  totalCatalogProducts,
}) => {
  const { user, switchingRole, switchDemoRole, signOut } = useAuth();
  const { totalCount, openDrawer } = useCart();
  const { pushToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const handleQuickDemo = async (role: "customer" | "admin") => {
    try {
      const nextUser = await switchDemoRole(role);
      pushToast(
        role === "admin"
          ? `Switched to Demo Admin (${nextUser.username})`
          : `Switched to Demo Customer (${nextUser.username})`,
        "success"
      );
      if (role === "admin") {
        navigate("/admin");
      } else if (location.pathname === "/admin" || location.pathname === "/login") {
        navigate("/");
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Demo login failed.", "error");
    }
  };

  const handleSearchInput = (value: string) => {
    onSearchChange(value);
    if (location.pathname !== "/") {
      navigate("/");
    }
  };

  return (
    <header className="site-header">
      <div className="header-top">
        <div className="brand-group">
          <Link to="/" className="brand-link">
            <span className="brand-mark">
              <KeyDeskMark size={18} />
            </span>
            <span className="brand-crumb">
              <span className="brand-owner">keydesk</span>
              <span className="brand-slash">/</span>
              <span className="brand-repo">peripherals</span>
            </span>
          </Link>
        </div>

        <div className="header-search-wrap">
          <span className="header-search-icon">
            <SearchIcon size={14} />
          </span>
          <input
            type="text"
            className="header-search-input"
            placeholder="Search keyboards, mice, hubs, SKU..."
            value={searchQuery}
            onChange={(e) => handleSearchInput(e.target.value)}
            aria-label="Search catalog products"
          />
          {searchQuery && (
            <button
              type="button"
              className="header-search-clear"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
            >
              x
            </button>
          )}
        </div>

        <div className="header-actions">
          {/* One-Click Demo Role Switcher (Customer <-> Admin) */}
          <div className="demo-switcher" aria-label="One-click demo role switcher">
            <span className="demo-switcher-label">Demo</span>
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => handleQuickDemo("customer")}
              className={`demo-role-btn ${user?.role === "customer" ? "is-active-customer" : ""}`}
            >
              <UserIcon size={12} />
              Customer
            </button>
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => handleQuickDemo("admin")}
              className={`demo-role-btn ${user?.role === "admin" ? "is-active-admin" : ""}`}
            >
              <ShieldIcon size={12} />
              Admin
            </button>
          </div>

          <button
            type="button"
            className="btn cart-trigger"
            onClick={openDrawer}
            aria-label="Open shopping cart"
          >
            <CartIcon size={15} />
            <span>Cart</span>
            {totalCount > 0 && <span className="cart-badge">{totalCount}</span>}
          </button>

          {user ? (
            <>
              <div className="user-chip" title={`${user.email} (${user.role})`}>
                <span className={`user-avatar-dot ${user.role}`} />
                <span className="mono">{user.username}</span>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  signOut();
                  pushToast("Signed out.", "info");
                  if (location.pathname === "/admin") navigate("/");
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <Link to="/login" className="btn btn-sm btn-primary">
              Sign in
            </Link>
          )}
        </div>
      </div>

      {/* GitHub UnderlineNav Tier */}
      <div className="underline-nav-bar">
        <nav className="underline-nav" aria-label="Primary navigation">
          <Link
            to="/"
            className={`underline-nav-item ${location.pathname === "/" ? "active" : ""}`}
          >
            <PackageIcon size={14} />
            <span>Storefront</span>
            <span className="counter-pill">{totalCatalogProducts}</span>
          </Link>

          <Link
            to="/orders"
            className={`underline-nav-item ${location.pathname === "/orders" ? "active" : ""}`}
          >
            <ReceiptIcon size={14} />
            <span>My Orders</span>
          </Link>

          <Link
            to="/admin"
            className={`underline-nav-item ${location.pathname === "/admin" ? "active" : ""}`}
          >
            <ShieldIcon size={14} />
            <span>Admin Dashboard</span>
            {user?.role === "admin" && <span className="status-pill pill-blue">Active</span>}
          </Link>
        </nav>

        <div className="nav-meta-right">
          <span className="label-outline mono">PostgreSQL + JWT</span>
          <a
            href="/api/docs"
            target="_blank"
            rel="noreferrer"
            className="label-outline mono"
          >
            API Docs
          </a>
        </div>
      </div>
    </header>
  );
};
