import React, { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { CartDrawer } from "./components/CartDrawer";
import { Navbar } from "./components/Navbar";
import { ToastContainer } from "./components/ToastContainer";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { ToastProvider } from "./context/ToastContext";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AuthPage } from "./pages/AuthPage";
import { OrdersPage } from "./pages/OrdersPage";
import { StorefrontPage } from "./pages/StorefrontPage";

const AppShell: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [totalCatalogProducts, setTotalCatalogProducts] = useState(15);

  return (
    <>
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        totalCatalogProducts={totalCatalogProducts}
      />

      <Routes>
        <Route
          path="/"
          element={
            <StorefrontPage
              searchQuery={searchQuery}
              onTotalCountChange={setTotalCatalogProducts}
            />
          }
        />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>
            KeyDesk &middot; Retail Order &amp; Inventory Management Platform &middot; Built by{" "}
            <strong>Leo Zheng</strong>
          </span>
          <div className="footer-links">
            <span className="mono">React + TypeScript + Flask + PostgreSQL</span>
            <a href="/api/docs" target="_blank" rel="noreferrer">
              OpenAPI Swagger
            </a>
          </div>
        </div>
      </footer>

      <CartDrawer />
      <ToastContainer />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <AppShell />
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
};

export default App;
