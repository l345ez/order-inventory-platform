"""Standalone CLI database seeding script.

Usage:
    python seed.py          # Seeds demo catalog & orders if database is empty
    python seed.py --reset  # Wipes all tables and re-seeds fresh demo data

Author: Leo Zheng
"""

from __future__ import annotations

import argparse

from app.config import Config
from app.database import Base, build_engine, build_session_factory
from app.services.seed_service import reset_demo_data, seed_if_empty


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed KeyDesk PostgreSQL database with demo data.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Clear existing records and re-seed fresh demo data.",
    )
    args = parser.parse_args()

    engine = build_engine(Config.DATABASE_URL)
    Base.metadata.create_all(bind=engine)
    session_factory = build_session_factory(engine)

    with session_factory() as db:
        if args.reset:
            summary = reset_demo_data(db)
            print(f"[KeyDesk] Database reset & seeded: {summary}")
        else:
            summary = seed_if_empty(db)
            if summary:
                print(f"[KeyDesk] Database seeded: {summary}")
            else:
                print("[KeyDesk] Database already populated; skipping seed (pass --reset to overwrite).")


if __name__ == "__main__":
    main()
