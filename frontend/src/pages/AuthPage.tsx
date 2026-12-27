import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { KeyDeskMark, ShieldIcon, UserIcon } from "../components/Icons";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export const AuthPage: React.FC = () => {
  const { signIn, signUp, switchDemoRole, switchingRole } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleDemo = async (role: "customer" | "admin") => {
    setError("");
    try {
      const nextUser = await switchDemoRole(role);
      pushToast(`Signed in as Demo ${role === "admin" ? "Admin" : "Customer"} (${nextUser.username}).`, "success");
      navigate(role === "admin" ? "/admin" : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo sign-in failed.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        const nextUser = await signIn(identifier, password);
        pushToast(`Welcome back, ${nextUser.username}.`, "success");
        navigate(nextUser.role === "admin" ? "/admin" : "/");
      } else {
        const nextUser = await signUp(username, email, password);
        pushToast(`Account created for ${nextUser.username}.`, "success");
        navigate("/");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-hero">
        <span className="brand-mark" style={{ width: "40px", height: "40px", margin: "0 auto" }}>
          <KeyDeskMark size={24} />
        </span>
        <h1>Sign in to KeyDesk</h1>
        <p>
          Instant zero-registration demo accounts for recruiters &amp; reviewers, or sign in with bcrypt + JWT credentials.
        </p>
      </div>

      {/* Prominent One-Click Demo Access Cards */}
      <section className="demo-cards-grid" aria-label="One-click demo access">
        <div className="demo-card">
          <div>
            <div className="demo-card-top">
              <h3>Demo Customer</h3>
              <span className="status-pill pill-green">Storefront</span>
            </div>
            <p>
              Browse desktop peripherals, test low-stock oversell blocking, place real orders, inspect history, and post verified reviews.
            </p>
          </div>
          <div className="demo-creds">customer@keydesk.demo / DemoPass123!</div>
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={switchingRole}
            onClick={() => handleDemo("customer")}
          >
            <UserIcon size={14} />
            One-Click Experience as Customer
          </button>
        </div>

        <div className="demo-card">
          <div>
            <div className="demo-card-top">
              <h3>Demo Admin</h3>
              <span className="status-pill pill-blue">Merchant Console</span>
            </div>
            <p>
              Monitor live KPIs &amp; 14-day activity heatmap, add/restock SKUs, toggle product listing, advance orders, or reset demo data.
            </p>
          </div>
          <div className="demo-creds">admin@keydesk.demo / AdminPass123!</div>
          <button
            type="button"
            className="btn btn-accent btn-block"
            disabled={switchingRole}
            onClick={() => handleDemo("admin")}
          >
            <ShieldIcon size={14} />
            One-Click Experience as Admin
          </button>
        </div>
      </section>

      <section className="gh-box auth-form-box">
        <div className="auth-mode-tabs">
          <button
            type="button"
            className={`auth-mode-tab ${mode === "login" ? "active" : ""}`}
            onClick={() => {
              setMode("login");
              setError("");
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`auth-mode-tab ${mode === "register" ? "active" : ""}`}
            onClick={() => {
              setMode("register");
              setError("");
            }}
          >
            Create Customer Account
          </button>
        </div>

        <div className="gh-box-body">
          <form className="auth-form" onSubmit={handleSubmit}>
            {error && <div className="auth-error-banner">{error}</div>}

            {mode === "login" ? (
              <div className="form-field">
                <label className="form-label" htmlFor="login-id">Username or Email</label>
                <input
                  id="login-id"
                  className="input"
                  placeholder="alex_chen or customer@keydesk.demo"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </div>
            ) : (
              <>
                <div className="form-field">
                  <label className="form-label" htmlFor="reg-username">Username</label>
                  <input
                    id="reg-username"
                    className="input"
                    placeholder="e.g., dev_builder"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="reg-email">Email</label>
                  <input
                    id="reg-email"
                    type="email"
                    className="input"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            <div className="form-field">
              <label className="form-label" htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                className="input"
                placeholder={mode === "register" ? "Minimum 8 characters" : "Enter password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={mode === "register" ? 8 : 1}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
              {submitting
                ? "Authenticating..."
                : mode === "login"
                  ? "Sign In with JWT"
                  : "Register & Sign In"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
};
