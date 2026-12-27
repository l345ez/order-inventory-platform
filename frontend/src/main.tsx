import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/navbar.css";
import "./styles/storefront.css";
import "./styles/drawer.css";
import "./styles/orders.css";
import "./styles/admin.css";
import "./styles/auth.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
