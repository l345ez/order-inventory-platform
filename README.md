# Retail Order & Inventory Management Platform (KeyDesk)

[![CI](https://github.com/l345ez/order-inventory-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/l345ez/order-inventory-platform/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19%20%2B%20TypeScript-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6.2-646CFF?logo=vite&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.1-000000?logo=flask&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20%2B%20Alembic-4169E1?logo=postgresql&logoColor=white)
![Pytest](https://img.shields.io/badge/Pytest-9.2-0A9EDC?logo=pytest&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue.svg)

**Live Demo:** https://order-inventory-platform.vercel.app  
**Interactive API Docs (Swagger):** https://keydesk-api-0clm.onrender.com/api/docs

> **Note:** The backend is hosted on Render's free tier and spins down after inactivity—please allow **45–60 seconds** for the first request to wake the server.

A full-stack **Retail Order & Inventory Management Platform** (**KeyDesk**) themed around a minimalist desktop digital peripherals store, built with a strict **layered Flask + SQLAlchemy + PostgreSQL** backend, a **Vite + React + TypeScript** frontend styled with modular pure CSS (GitHub Primer Dark), and an automated **Pytest** integration test suite.

Designed around production retail commerce and warehouse operations—real-time stock badges and search/pagination, slide-over cart drawer with stock-limit guards, atomic row-locked checkout (`SELECT ... FOR UPDATE`) to prevent overselling, bcrypt + JWT role-based access control, verified customer reviews, and a merchant operations console with live KPIs, 14-day fulfillment activity heatmap, order status pipeline (`Pending -> Preparing -> Completed`), and one-click demo data reset.

---

## Table of Contents

- [Key Features](#key-features)
- [Screenshots](#screenshots)
- [Layered Architecture](#layered-architecture)
- [Core Engineering Mechanisms](#core-engineering-mechanisms)
- [Database ER Diagram](#database-er-diagram)
- [API Reference](#api-reference)
- [Quick Start & Run Guide](#quick-start--run-guide)
- [Demo Accounts & Interactive Testing](#demo-accounts--interactive-testing)
- [Automated Test Suite](#automated-test-suite)
- [Project Structure](#project-structure)
- [Author & License](#author--license)

---

## Key Features

| Role | Capabilities |
| :--- | :--- |
| **Customer** | Self-registration with salted `bcrypt` password hashing or zero-registration one-click Demo Customer access, real-time catalog search (name, SKU, description), category filter tabs (`Keyboards`, `Mice & Audio`, `Desk & Lighting`, `Cables & Hubs`), server-side pagination and sorting, real-time colored stock badges (`In Stock`, `Low Stock: 2`, disabled `Out of Stock`), slide-over Cart Drawer with stock-cap Toast warnings, atomic checkout with live stock deduction, personal order history (`Pending` / `Preparing` / `Completed` status pills), and verified-purchase star reviews. |
| **Merchant Administrator** | Protected by strict JWT RBAC (`403 Forbidden` for Customer tokens), top-bar one-click Demo Admin access, real-time KPI dashboard (`Total Orders`, `Total Revenue`, `Low Stock Alerts`, `Active Catalog`), GitHub-style 14-day fulfillment activity heatmap, full inventory management table (create new SKUs, inline price & stock editing, `+10` quick restock, one-click list/unlist toggle), reverse-chronological order fulfillment table with `Pending -> Preparing -> Completed` status transitions, and a one-click **Reset Demo Data** action to restore clean seeded state. |

---

## Screenshots

| Storefront Catalog & Real-Time Stock Badges | Slide-Over Cart Drawer & Stock-Limit Guard |
| :---: | :---: |
| ![Storefront Catalog](docs/screenshots/01-storefront.png) | ![Cart Drawer Stock Guard](docs/screenshots/02-cart-drawer-stock-guard.png) |

| Merchant KPI Console, 14-Day Heatmap & Inventory | Order Fulfillment Pipeline (`Pending → Completed`) |
| :---: | :---: |
| ![Admin Inventory Console](docs/screenshots/04-admin-inventory.png) | ![Admin Order Fulfillment](docs/screenshots/05-admin-orders.png) |

| Customer Order History & Verified Reviews | One-Click Demo Auth & OpenAPI Swagger (`/api/docs`) |
| :---: | :---: |
| ![Customer Orders](docs/screenshots/03-my-orders-reviews.png) | ![OpenAPI Swagger Docs](docs/screenshots/07-openapi-swagger.png) |

---

## Layered Architecture

The codebase separates the React/TypeScript SPA (`frontend/`) from a 4-layer Flask REST API (`backend/`) so HTTP routing, request validation, transactional business logic, and SQLAlchemy ORM persistence stay cleanly decoupled:

```mermaid
flowchart TB
    subgraph L1["Frontend Presentation Layer (frontend/src — React 19 + TypeScript + Pure CSS)"]
        NAV["Navbar (Search · Demo Role Switcher · UnderlineNav · Cart Badge)"]
        PAGES["StorefrontPage · OrdersPage · AdminDashboardPage · AuthPage<br/>CartDrawer · ProductDetailModal · ProductFormModal · ActivityHeatmap"]
        API["Typed Fetch Client (api/client.ts · Bearer JWT · Structured Errors)"]
    end

    subgraph L2["HTTP Routes & Validation Layer (backend/app/routes & schemas)"]
        ROUTES["auth_bp · products_bp · orders_bp · reviews_bp · admin_bp · health_bp (/api/docs)"]
        SCHEMAS["Pydantic v2 Schemas (Register · Login · Product · Order · Review)"]
        RBAC["@jwt_required · @admin_required (401 / 403 Guards)"]
    end

    subgraph L3["Business Service Layer (backend/app/services)"]
        SRV1["auth_service (bcrypt Hashing · HS256 JWT Issuance)"]
        SRV2["product_service (Paginated Search · Filter · Admin CRUD)"]
        SRV3["order_service (Row-Locked Transactional Checkout · Fulfillment · KPIs)"]
        SRV4["review_service (Verified-Purchase Guard) · seed_service (Seed & Reset)"]
    end

    subgraph L4["ORM & Migration Layer (backend/app/models & alembic)"]
        MODELS["User · Product · Order · OrderItem · Review (SQLAlchemy 2.0)"]
        ALEMBIC["Alembic Versioned Migrations (0001_initial_schema.py)"]
    end

    DB[("PostgreSQL 16<br/>5 Normalized Tables + CHECK & FK Constraints<br/>SELECT ... FOR UPDATE Row Locks")]

    NAV --> PAGES
    PAGES --> API
    API -->|"HTTPS JSON + Bearer JWT"| ROUTES
    ROUTES --> RBAC
    ROUTES --> SCHEMAS
    ROUTES -->|"Delegates workflows"| L3
    L3 -->|"Queries & atomic commits"| MODELS
    ALEMBIC -->|"Manages DDL schema"| DB
    MODELS -->|"psycopg v3 driver"| DB
```

| Layer / Directory | Scope | Responsibility |
| :--- | :---: | :--- |
| `frontend/src/` | React + TS + CSS | GitHub Primer Dark desktop UI, modular CSS tokens, React Context state (`Auth`, `Cart`, `Toast`), and typed Fetch API wrappers. |
| `backend/app/routes/` & `schemas/` | 6 Blueprints + Pydantic v2 | REST endpoints, OpenAPI 3.0.3 Swagger UI (`/api/docs`), JWT/RBAC decorators, and strict request payload validation. |
| `backend/app/services/` | 5 Service Modules | Authentication (`bcrypt` + `PyJWT`), paginated catalog querying, row-locked checkout transactions, order state transitions, KPI analytics, and idempotent seeding. |
| `backend/app/models/` & `alembic/` | 5 ORM Tables + Migrations | SQLAlchemy 2.0 declarative models with `CHECK` constraints (`stock_quantity >= 0`, `price >= 0`, `rating 1..5`) and versioned PostgreSQL migrations. |

---

## Core Engineering Mechanisms

Key transactional and security invariants enforced across the platform and verified by automated Pytest cases:

```mermaid
sequenceDiagram
    participant C as Customer (Browser)
    participant R as Flask Route (/api/orders)
    participant S as order_service
    participant PG as PostgreSQL 16

    C->>R: POST /api/orders (Bearer JWT + cart items)
    R->>R: Validate JWT & Pydantic OrderCreateRequest
    R->>S: create_order_transactional(user, items)
    S->>PG: BEGIN TRANSACTION
    S->>PG: SELECT * FROM products WHERE id IN (...) ORDER BY id FOR UPDATE
    alt Any SKU inactive or stock_quantity < requested
        S->>PG: ROLLBACK
        S-->>C: 409 Conflict (INSUFFICIENT_STOCK + shortfalls detail)
    else Sufficient stock for every item
        S->>PG: UPDATE products SET stock_quantity = stock_quantity - qty
        S->>PG: INSERT INTO orders & order_items
        S->>PG: COMMIT
        S-->>C: 201 Created (Order payload + updated inventory persisted)
    end
```

| Mechanism | Implementation | Engineering Rationale |
| :--- | :--- | :--- |
| **Atomic Oversell Prevention** | `order_service.create_order_transactional()` | Aggregates duplicate SKUs, sorts `product_id`s before locking rows with `SELECT ... FOR UPDATE` to prevent circular deadlocks, and rolls back the entire transaction with `409 Conflict` if any line item lacks stock. |
| **JWT + bcrypt RBAC** | `auth_service.py` & `auth_decorators.py` | Passwords are salted and hashed via `bcrypt` (`$2b$`); stateless `HS256` JWT tokens encode user ID and role (`customer` / `admin`), while `@admin_required` strictly returns `403 Forbidden` to non-admin callers. |
| **Order State Machine** | `ALLOWED_STATUS_TRANSITIONS` (`order.py`) | Enforces forward-only fulfillment transitions (`Pending -> Preparing -> Completed`) and rejects invalid backward rollbacks (e.g., `Completed -> Pending`) with `400 Bad Request`. |
| **Database Seeding & Reset** | `seed_service.py` & `POST /api/admin/demo/reset` | Eliminates hardcoded frontend mock arrays; persists all demo SKUs, historical orders, and reviews directly in PostgreSQL, with one-click cleanup and fresh Admin JWT re-issuance for demo maintainability. |

---

## Database ER Diagram

PostgreSQL foreign keys, unique constraints, and `CHECK` rules enforce referential and inventory integrity across all **5 normalized tables**:

```mermaid
erDiagram
    users {
        INTEGER id PK
        VARCHAR username UK
        VARCHAR email UK
        VARCHAR password_hash
        VARCHAR role
        TIMESTAMPTZ created_at
    }

    products {
        INTEGER id PK
        VARCHAR sku UK
        VARCHAR name
        VARCHAR category
        TEXT description
        NUMERIC price
        INTEGER stock_quantity
        VARCHAR image_url
        BOOLEAN is_active
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    orders {
        INTEGER id PK
        VARCHAR order_number UK
        INTEGER user_id FK
        VARCHAR status
        NUMERIC total_amount
        VARCHAR shipping_note
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    order_items {
        INTEGER id PK
        INTEGER order_id FK
        INTEGER product_id FK
        VARCHAR product_name
        VARCHAR product_sku
        NUMERIC unit_price
        INTEGER quantity
        NUMERIC subtotal
    }

    reviews {
        INTEGER id PK
        INTEGER user_id FK
        INTEGER product_id FK
        INTEGER order_id FK
        INTEGER rating
        TEXT comment
        TIMESTAMPTZ created_at
    }

    users ||--o{ orders : "places (CASCADE)"
    users ||--o{ reviews : "writes (CASCADE)"
    products ||--o{ order_items : "referenced in (RESTRICT)"
    products ||--o{ reviews : "receives (CASCADE)"
    orders ||--|{ order_items : "contains (CASCADE)"
    orders ||--o{ reviews : "verifies (SET NULL)"
```

---

## API Reference

Interactive **OpenAPI 3.0.3 Swagger UI** is served live at `/api/docs` (raw JSON schema at `/api/openapi.json`).

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Service health & live database connectivity (`SELECT 1`) check. |
| `POST` | `/api/auth/register` | Public | Register a Customer account (`bcrypt` hash) and issue JWT. |
| `POST` | `/api/auth/login` | Public | Authenticate by username or email and return JWT. |
| `POST` | `/api/auth/demo-login` | Public | One-click JWT sign-in for seeded `customer` or `admin` account. |
| `GET` | `/api/auth/me` | Authenticated | Return the currently authenticated user profile. |
| `GET` | `/api/products` | Public | Paginated storefront catalog (`search`, `category`, `sort`, `page`, `per_page`). |
| `GET` | `/api/products/:id` | Public | Single product detail with verified customer reviews. |
| `POST` | `/api/orders` | Authenticated | Atomic checkout with row-locked inventory deduction (`409` on shortfall). |
| `GET` | `/api/orders/me` | Authenticated | Authenticated customer's order history in reverse chronological order. |
| `POST` | `/api/reviews` | Authenticated | Create or update a verified-purchase product review (`403` if unpurchased). |
| `GET` | `/api/admin/dashboard` | **Admin (403)** | Live KPI totals and 14-day fulfillment activity heatmap data. |
| `GET` / `POST` | `/api/admin/products` | **Admin (403)** | List all products (including unlisted) / create new SKU. |
| `PATCH` | `/api/admin/products/:id` | **Admin (403)** | Update price, restock inventory quantity, or toggle `is_active`. |
| `GET` | `/api/admin/orders` | **Admin (403)** | List all customer orders across the store with status filtering. |
| `PATCH` | `/api/admin/orders/:id/status` | **Admin (403)** | Advance fulfillment status (`Pending -> Preparing -> Completed`). |
| `POST` | `/api/admin/demo/reset` | **Admin (403)** | Wipe transactional data and re-run `seed.py` cleanly. |

---

## Quick Start & Run Guide

### Prerequisites

- **Docker & Docker Compose** (recommended for one-command PostgreSQL 16 + Flask + Nginx startup)
- Or for local development: **Python 3.12+**, **Node.js 20+**, and **PostgreSQL 16** (SQLite fallback is supported automatically if `DATABASE_URL` is omitted)

### Docker Compose (One-Command Full Stack)

```bash
# 1. Clone the repository
git clone https://github.com/l345ez/order-inventory-platform.git
cd order-inventory-platform

# 2. Build and start PostgreSQL 16, Flask API (Gunicorn), and Nginx Frontend
docker compose up --build
```

- **Web Application**: `http://localhost:3000`
- **Backend Health Check**: `http://localhost:5000/api/health`
- **Swagger API Docs**: `http://localhost:5000/api/docs`

### Local Development & Test

```bash
# Backend setup, migration, seeding & tests
cd backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS / Linux:      source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python seed.py
pytest -v
python run.py

# Frontend dev server & production build (in a second terminal)
cd frontend
npm install
npm run dev
npm run build
```

### Cloud Deployment (Vercel + Render + Neon / Supabase)

1. **Managed PostgreSQL (Neon or Supabase)**: Create a PostgreSQL 16 database and copy its connection URI (`postgresql://...`).
2. **Backend API (Render)**: Deploy from this repository using `render.yaml` (`rootDir: backend`). Render automatically runs `alembic upgrade head && python seed.py && gunicorn ...`.
3. **Frontend SPA (Vercel)**: Import this repository with Root Directory set to `frontend` (`vercel.json` handles SPA routing) and configure `VITE_API_BASE_URL` pointing to the Render service URL.

### Runtime Environment Variables

| Variable | Component | Description |
| :--- | :---: | :--- |
| `DATABASE_URL` | Backend | PostgreSQL connection string (`postgresql+psycopg://...`; `postgres://` is auto-normalized). |
| `JWT_SECRET_KEY` | Backend | Secret key used to sign `HS256` JWT access tokens. |
| `CORS_ORIGINS` | Backend | Comma-separated list of allowed frontend origins (e.g. Vercel deployment URL). |
| `AUTO_SEED_DEMO_DATA` | Backend | Automatically runs `seed_if_empty()` on startup when the database is empty (`true`/`false`). |
| `VITE_API_BASE_URL` | Frontend | Deployed backend base URL (leave blank locally to use the Vite `/api` dev proxy). |

---

## Demo Accounts & Interactive Testing

### Seeded Demo Accounts

| Role | Email | Password | Notes |
| :--- | :--- | :--- | :--- |
| **Customer** | `customer@keydesk.demo` | `DemoPass123!` | Username `alex_chen`; pre-populated with 3 historical orders (`Completed` / `Preparing`) and verified reviews. |
| **Customer** | `maya@keydesk.demo` | `DemoPass123!` | Username `maya_lin`; has a `Pending` historical order ready for admin fulfillment testing. |
| **Administrator** | `admin@keydesk.demo` | `AdminPass123!` | Username `leo_admin`; full access to KPIs, inventory management, order transitions, and Demo Reset. |

Both `Customer` and `Admin` can also be activated in one click from the **Demo** switcher in the top navigation bar or the **Sign In** page without typing credentials.

### Demo Inventory & Oversell Testing

- **Normal Stock (12 SKUs)**: Stock quantities `16–48` across 4 desktop peripheral categories with unified minimalist technical line-art illustrations.
- **Low-Stock Bait Items (2 SKUs, Stock = `2`)**: `KeyDesk Split-60 Ergonomic Keyboard` (`SKU-KB-060`) and `MagCharge 3-in-1 Aluminum Desk Stand` (`SKU-HB-030`) appear directly on Page 1 with amber `Low Stock: 2` badges so reviewers can immediately test cart stock-cap Toast alerts and buying out an item to `Out of Stock (0)`.
- **Out-of-Stock Item (1 SKU, Stock = `0`)**: `ErgoArm Heavy-Duty Monitor Mount` (`SKU-DK-120`) renders on Page 1 with a disabled gray `Out of Stock` button.
- **One-Click Recovery**: Clicking **Reset Demo Data** in the Merchant Console top-right wipes test mutations and re-runs `seed.py` cleanly.

---

## Automated Test Suite

Tests run automatically in **GitHub Actions** against a live **PostgreSQL 16** service container (and locally against isolated in-memory databases) so every run is deterministic and leaves zero leftover state.

| Test Module | Tests | Core Scenarios Covered |
| :--- | :---: | :--- |
| `test_auth.py` | 4 | Salted `bcrypt` (`$2b$`) password hashing on registration, credential login + `/api/auth/me` JWT verification, `401` on invalid credentials, missing/tampered Bearer token rejection. |
| `test_orders.py` | 4 | Atomic inventory deduction on checkout, `409 Conflict` oversell rejection with full multi-item transaction rollback, buying the last `2` units transitioning a SKU to `out_of_stock`, and rejecting orders for seeded `0`-stock items. |
| `test_admin_rbac.py` | 3 | Strict `403 Forbidden` enforcement for Customer JWTs across all 7 `/api/admin/*` endpoints, Admin SKU creation/restocking/unlisting + `Pending -> Preparing -> Completed` transitions (rejecting backward transitions), and `Reset Demo Data` state restoration. |
| `test_reviews.py` | 2 | Catalog search, category filtering, and server-side pagination counts; verified-purchase review guard (`403 PURCHASE_REQUIRED` before buying, `201 Created` after ordering). |
| **Total** | **13** | **All passing (`pytest -v` — 0 failures, 0 errors)** |

---

## Project Structure

```text
order-inventory-platform/
├── .github/
│   └── workflows/
│       └── ci.yml                       # GitHub Actions CI (PostgreSQL 16 + Alembic + Pytest + Vite build)
├── backend/
│   ├── alembic/
│   │   ├── env.py                       # Alembic environment reading Config.DATABASE_URL
│   │   └── versions/
│   │       └── 0001_initial_schema.py   # Initial 5-table relational schema migration
│   ├── app/
│   │   ├── models/                      # SQLAlchemy ORM models (users, products, orders, order_items, reviews)
│   │   ├── routes/                      # Flask blueprints (auth, products, orders, reviews, admin, health/docs)
│   │   ├── schemas/                     # Pydantic v2 validation schemas
│   │   ├── services/                    # Business logic, row-locked checkout, analytics & seeding
│   │   └── utils/                       # JWT/RBAC decorators & structured APIError
│   ├── tests/                           # Pytest integration suite (4 test modules + conftest harness)
│   ├── Dockerfile                       # Production container (alembic upgrade + seed + gunicorn)
│   ├── pyproject.toml                   # Pytest configuration
│   ├── requirements.txt                 # Python dependencies (Flask, SQLAlchemy, Alembic, psycopg, PyJWT, bcrypt)
│   ├── run.py                           # WSGI / local dev server entry point
│   └── seed.py                          # Standalone idempotent & --reset database seeder
├── docs/
│   └── screenshots/                     # Verified desktop UI & OpenAPI Swagger screenshots
├── frontend/
│   ├── public/images/products/          # 15 unified minimalist line-art peripheral illustrations
│   ├── src/
│   │   ├── api/                         # Typed Fetch wrapper & endpoint clients
│   │   ├── components/                  # Navbar, ProductCard, CartDrawer, Modals, ActivityHeatmap, Icons
│   │   ├── context/                     # AuthContext, CartContext, ToastContext
│   │   ├── pages/                       # StorefrontPage, OrdersPage, AdminDashboardPage, AuthPage
│   │   └── styles/                      # Modular pure CSS (GitHub Primer Dark tokens)
│   ├── Dockerfile                       # Multi-stage Vite build + Nginx reverse proxy
│   ├── nginx.conf                       # SPA fallback & /api proxy to Flask backend
│   ├── package.json                     # React 19, TypeScript 5.7, Vite 6.2
│   └── vercel.json                      # Vercel SPA rewrite rules
├── .env.example                         # Docker Compose environment template
├── .gitignore                           # Excludes .venv/, node_modules/, dist/, *.db, .env
├── docker-compose.yml                   # PostgreSQL 16 + Flask API + Nginx Frontend orchestration
├── LICENSE                              # MIT License
├── README.md
└── render.yaml                          # Render backend deployment blueprint
```

---

## Author & License

Developed and maintained by **Leo Zheng**.
Released under the [MIT License](LICENSE).
