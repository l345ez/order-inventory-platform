"""Database seeding and one-click Demo Data Reset service.

Seeds a realistic Desktop Digital Peripherals catalog into PostgreSQL:
- 12 normal-stock products across 4 categories (stock 16-48)
- 2 low-stock "bait" products (stock = 2) for testing oversell guards & stockout flows
- 1 out-of-stock product (stock = 0) to demonstrate disabled Out of Stock UI immediately
- 4 historical orders across Pending / Preparing / Completed states
- 5 verified-purchase product reviews

Author: Leo Zheng
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.models import Order, OrderItem, OrderStatus, Product, Review, User, UserRole
from app.services.auth_service import hash_password

SEED_PRODUCTS: list[dict] = [
    # --- 12 Normal Stock Items ---
    {
        "sku": "SKU-KB-075",
        "name": "KeyDesk K75 Aluminum Mechanical Keyboard",
        "category": "Keyboards",
        "description": "Gasket-mounted 75% CNC aluminum mechanical keyboard with hot-swappable tactile switches, south-facing LEDs, and anodized rotary encoder.",
        "price": Decimal("149.00"),
        "stock_quantity": 24,
        "image_url": "/images/products/k75-keyboard.jpg",
        "is_active": True,
    },
    {
        "sku": "SKU-KB-065",
        "name": "KeyDesk K65 Low-Profile Wireless Keyboard",
        "category": "Keyboards",
        "description": "Ultra-slim 65% tri-mode wireless mechanical keyboard with low-profile tactile switches, matte PBT keycaps, and 200-hour battery life.",
        "price": Decimal("119.00"),
        "stock_quantity": 32,
        "image_url": "/images/products/k65-wireless.jpg",
        "is_active": True,
    },
    {
        "sku": "SKU-KB-020",
        "name": "KeyDesk Numpad Pro Macro Pad",
        "category": "Keyboards",
        "description": "Programmable 20-key CNC aluminum numpad and macro pad with dual knurled rotary knobs and full QMK/VIA layer customization.",
        "price": Decimal("59.00"),
        "stock_quantity": 18,
        "image_url": "/images/products/numpad-macro.jpg",
        "is_active": True,
    },
    # --- Low Stock "Bait" Item #1 (stock = 2, immediately visible on Page 1) ---
    {
        "sku": "SKU-KB-060",
        "name": "KeyDesk Split-60 Ergonomic Keyboard",
        "category": "Keyboards",
        "description": "Tented split 60% mechanical keyboard with magnetic palm supports and TRRS interconnect cable. Limited studio production batch.",
        "price": Decimal("199.00"),
        "stock_quantity": 2,
        "image_url": "/images/products/split60-keyboard.svg",
        "is_active": True,
    },
    {
        "sku": "SKU-MS-054",
        "name": "AeroLite 54g Wireless Mouse",
        "category": "Mice & Audio",
        "description": "Ultralight 54g ergonomic wireless mouse equipped with a 26K DPI optical sensor, optical main switches, and 4KHz USB-C receiver.",
        "price": Decimal("89.00"),
        "stock_quantity": 29,
        "image_url": "/images/products/aerolite-mouse.jpg",
        "is_active": True,
    },
    {
        "sku": "SKU-MS-080",
        "name": "TrackSphere Precision Trackball",
        "category": "Mice & Audio",
        "description": "Sculpted thumb-operated wireless trackball mouse engineered for multi-monitor workstation precision and reduced wrist strain.",
        "price": Decimal("74.00"),
        "stock_quantity": 19,
        "image_url": "/images/products/tracksphere-mouse.jpg",
        "is_active": True,
    },
    # --- Low Stock "Bait" Item #2 (stock = 2, immediately visible on Page 1) ---
    {
        "sku": "SKU-HB-030",
        "name": "MagCharge 3-in-1 Aluminum Desk Stand",
        "category": "Cables & Hubs",
        "description": "Weighted CNC-milled aluminum Qi2 magnetic charging stand for phone, smartwatch, and wireless earbuds with braided USB-C power input.",
        "price": Decimal("84.00"),
        "stock_quantity": 2,
        "image_url": "/images/products/magcharge-stand.svg",
        "is_active": True,
    },
    # --- Out of Stock Item (stock = 0, immediately demonstrates disabled Out of Stock UI on Page 1) ---
    {
        "sku": "SKU-DK-120",
        "name": "ErgoArm Heavy-Duty Monitor Mount",
        "category": "Desk & Lighting",
        "description": "Articulated gas-spring aluminum single monitor arm with integrated cable channel supporting ultrawide displays up to 49 inches.",
        "price": Decimal("115.00"),
        "stock_quantity": 0,
        "image_url": "/images/products/ergoarm-mount.svg",
        "is_active": True,
    },
    {
        "sku": "SKU-AU-012",
        "name": "StudioBar USB-C Condenser Mic",
        "category": "Mice & Audio",
        "description": "Cardioid desktop condenser microphone on a weighted metal base with hardware mute LED, tactile gain dial, and zero-latency monitoring.",
        "price": Decimal("109.00"),
        "stock_quantity": 21,
        "image_url": "/images/products/studiobar-mic.jpg",
        "is_active": True,
    },
    {
        "sku": "SKU-AU-045",
        "name": "PulseDAC Desktop Headphone Amp",
        "category": "Mice & Audio",
        "description": "Compact anodized desktop DAC and balanced headphone amplifier with stepped aluminum volume attenuator and clean 32-bit/384kHz output.",
        "price": Decimal("129.00"),
        "stock_quantity": 16,
        "image_url": "/images/products/pulsedac-amp.jpg",
        "is_active": True,
    },
    {
        "sku": "SKU-LT-001",
        "name": "LumiBar Pro Monitor Light Bar",
        "category": "Desk & Lighting",
        "description": "Asymmetric optical LED monitor light bar with weighted clamp, CRI 97+ illumination, zero screen glare, and wireless dimmer puck.",
        "price": Decimal("68.00"),
        "stock_quantity": 35,
        "image_url": "/images/products/lumibar-light.jpg",
        "is_active": True,
    },
    {
        "sku": "SKU-DK-900",
        "name": "TopoGrid Desk Mat (900x400mm)",
        "category": "Desk & Lighting",
        "description": "Micro-woven low-friction workstation desk mat with flush-stitched perimeter, 4mm natural rubber base, and minimalist contour lines.",
        "price": Decimal("32.00"),
        "stock_quantity": 48,
        "image_url": "/images/products/topogrid-mat.jpg",
        "is_active": True,
    },
    {
        "sku": "SKU-HB-011",
        "name": "DockCore 11-in-1 Thunderbolt Hub",
        "category": "Cables & Hubs",
        "description": "Dual-4K machined aluminum docking station featuring 100W PD pass-through, 2.5GbE Ethernet, UHS-II SD reader, and 10Gbps USB-C ports.",
        "price": Decimal("139.00"),
        "stock_quantity": 22,
        "image_url": "/images/products/dockcore-hub.svg",
        "is_active": True,
    },
    {
        "sku": "SKU-CB-005",
        "name": "Coiled Aviator USB-C Cable",
        "category": "Cables & Hubs",
        "description": "Double-sleeved Techflex braided USB-C mechanical keyboard cable with tight reverse-coil memory and matte-black GX16 aviator connector.",
        "price": Decimal("36.00"),
        "stock_quantity": 40,
        "image_url": "/images/products/aviator-cable.svg",
        "is_active": True,
    },
    {
        "sku": "SKU-KB-108",
        "name": "MonoPBT Monochrome Keycap Set",
        "category": "Keyboards",
        "description": "132-key Cherry-profile dye-sublimated thick PBT keycap set in slate charcoal and crisp off-white with coral accent Esc/Enter keys.",
        "price": Decimal("48.00"),
        "stock_quantity": 42,
        "image_url": "/images/products/pbt-keycaps.jpg",
        "is_active": True,
    },
]


def seed_demo_data(db: Session) -> dict[str, int]:
    """Insert demo accounts, peripheral catalog, historical orders, and reviews."""
    now = datetime.now(timezone.utc)

    # 1. Seed users (bcrypt-hashed passwords)
    customer = User(
        username="alex_chen",
        email="customer@keydesk.demo",
        password_hash=hash_password("DemoPass123!"),
        role=UserRole.CUSTOMER.value,
        created_at=now - timedelta(days=14),
    )
    customer_two = User(
        username="maya_lin",
        email="maya@keydesk.demo",
        password_hash=hash_password("DemoPass123!"),
        role=UserRole.CUSTOMER.value,
        created_at=now - timedelta(days=10),
    )
    admin = User(
        username="leo_admin",
        email="admin@keydesk.demo",
        password_hash=hash_password("AdminPass123!"),
        role=UserRole.ADMIN.value,
        created_at=now - timedelta(days=30),
    )
    db.add_all([customer, customer_two, admin])
    db.flush()

    # 2. Seed 15 products
    products_by_sku: dict[str, Product] = {}
    for index, item in enumerate(SEED_PRODUCTS):
        product = Product(
            sku=item["sku"],
            name=item["name"],
            category=item["category"],
            description=item["description"],
            price=item["price"],
            stock_quantity=item["stock_quantity"],
            image_url=item["image_url"],
            is_active=item["is_active"],
            created_at=now - timedelta(days=20 - index),
            updated_at=now - timedelta(days=max(1, 10 - index)),
        )
        db.add(product)
        products_by_sku[item["sku"]] = product
    db.flush()

    # 3. Seed 4 realistic historical orders spanning Pending / Preparing / Completed
    historical_orders_spec = [
        {
            "order_number": "KD-261215-A1B2",
            "user": customer,
            "status": OrderStatus.COMPLETED.value,
            "days_ago": 11,
            "shipping_note": "Deliver to studio reception desk.",
            "lines": [
                ("SKU-KB-075", 1),
                ("SKU-CB-005", 1),
            ],
        },
        {
            "order_number": "KD-261220-C3D4",
            "user": customer,
            "status": OrderStatus.COMPLETED.value,
            "days_ago": 6,
            "shipping_note": "Standard parcel locker drop-off.",
            "lines": [
                ("SKU-MS-054", 1),
                ("SKU-DK-900", 1),
            ],
        },
        {
            "order_number": "KD-261224-E5F6",
            "user": customer,
            "status": OrderStatus.PREPARING.value,
            "days_ago": 2,
            "shipping_note": "Include calibration certificate.",
            "lines": [
                ("SKU-LT-001", 1),
                ("SKU-KB-020", 1),
            ],
        },
        {
            "order_number": "KD-261226-G7H8",
            "user": customer_two,
            "status": OrderStatus.PENDING.value,
            "days_ago": 0,
            "shipping_note": "Express weekday delivery.",
            "lines": [
                ("SKU-HB-011", 1),
                ("SKU-AU-012", 1),
            ],
        },
    ]

    created_orders: dict[str, Order] = {}
    for spec in historical_orders_spec:
        order_items: list[OrderItem] = []
        total = Decimal("0.00")
        for sku, qty in spec["lines"]:
            prod = products_by_sku[sku]
            subtotal = (Decimal(prod.price) * qty).quantize(Decimal("0.01"))
            total += subtotal
            order_items.append(
                OrderItem(
                    product_id=prod.id,
                    product_name=prod.name,
                    product_sku=prod.sku,
                    unit_price=prod.price,
                    quantity=qty,
                    subtotal=subtotal,
                )
            )

        ts = now - timedelta(days=spec["days_ago"], hours=3)
        order = Order(
            order_number=spec["order_number"],
            user_id=spec["user"].id,
            status=spec["status"],
            total_amount=total,
            shipping_note=spec["shipping_note"],
            created_at=ts,
            updated_at=ts + timedelta(hours=2),
            items=order_items,
        )
        db.add(order)
        created_orders[spec["order_number"]] = order
    db.flush()

    # 4. Seed 5 verified-purchase reviews
    reviews_spec = [
        (
            customer,
            "SKU-KB-075",
            "KD-261215-A1B2",
            5,
            "Rock-solid CNC chassis with zero ping. The rotary knob has crisp detents and the gasket mount feels great during long coding sessions.",
            9,
        ),
        (
            customer,
            "SKU-CB-005",
            "KD-261215-A1B2",
            5,
            "Coils sit completely flat on the desk mat and the matte GX16 aviator connector feels substantial.",
            8,
        ),
        (
            customer,
            "SKU-MS-054",
            "KD-261220-C3D4",
            5,
            "54 grams without a single honeycomb cutout. Tracking is effortless on the TopoGrid mat and battery easily lasts a week.",
            4,
        ),
        (
            customer,
            "SKU-DK-900",
            "KD-261220-C3D4",
            4,
            "Clean minimal desk aesthetics and smooth stitched edges. Laid flat straight out of the tube.",
            4,
        ),
        (
            customer_two,
            "SKU-HB-011",
            "KD-261226-G7H8",
            5,
            "Drives dual 4K 60Hz displays plus 2.5GbE from a single USB-C cable without running hot.",
            1,
        ),
    ]

    for user_obj, sku, ord_no, rating, comment, days_ago in reviews_spec:
        db.add(
            Review(
                user_id=user_obj.id,
                product_id=products_by_sku[sku].id,
                order_id=created_orders[ord_no].id,
                rating=rating,
                comment=comment,
                created_at=now - timedelta(days=days_ago),
            )
        )

    db.commit()
    return {
        "users": 3,
        "products": len(SEED_PRODUCTS),
        "orders": len(historical_orders_spec),
        "reviews": len(reviews_spec),
    }


def seed_if_empty(db: Session) -> dict[str, int] | None:
    """Seed demo data only when the database has no products and no users."""
    product_count = int(db.execute(select(func.count(Product.id))).scalar_one())
    user_count = int(db.execute(select(func.count(User.id))).scalar_one())
    if product_count == 0 and user_count == 0:
        return seed_demo_data(db)
    return None


def reset_demo_data(db: Session) -> dict[str, int]:
    """Wipe all transactional & catalog tables and re-seed fresh demo data cleanly."""
    db.execute(delete(Review))
    db.execute(delete(OrderItem))
    db.execute(delete(Order))
    db.execute(delete(Product))
    db.execute(delete(User))
    db.commit()
    return seed_demo_data(db)
