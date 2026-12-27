"""Flask application factory for KeyDesk Retail Order & Inventory Management Platform.

Author: Leo Zheng
"""

from __future__ import annotations

from flask import Flask, g, jsonify
from flask_cors import CORS
from pydantic import ValidationError

from app.config import Config, normalize_database_url
from app.database import Base, build_engine, build_session_factory
from app.routes import ALL_BLUEPRINTS
from app.services.seed_service import seed_if_empty
from app.utils.exceptions import APIError


def create_app(config_overrides: dict | None = None) -> Flask:
    """Create and configure the KeyDesk Flask application."""
    app = Flask(__name__)
    app.config.from_object(Config)
    if config_overrides:
        app.config.update(config_overrides)

    app.config["DATABASE_URL"] = normalize_database_url(app.config["DATABASE_URL"])

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=False,
    )

    engine = build_engine(app.config["DATABASE_URL"])
    session_factory = build_session_factory(engine)
    app.extensions["db_engine"] = engine
    app.extensions["db_session_factory"] = session_factory

    # Ensure tables exist (safe alongside Alembic migrations) and auto-seed when empty
    Base.metadata.create_all(bind=engine)
    if app.config.get("AUTO_SEED_DEMO_DATA", True):
        with session_factory() as db:
            seed_if_empty(db)

    @app.before_request
    def _open_db_session():
        g.db = session_factory()

    @app.teardown_request
    def _close_db_session(exception=None):
        db = g.pop("db", None)
        if db is not None:
            if exception is not None:
                db.rollback()
            db.close()

    @app.errorhandler(APIError)
    def _handle_api_error(err: APIError):
        return jsonify(err.to_dict()), err.status_code

    @app.errorhandler(ValidationError)
    def _handle_validation_error(err: ValidationError):
        errors = [
            {
                "field": ".".join(str(loc) for loc in item.get("loc", [])),
                "message": item.get("msg", "Invalid value"),
            }
            for item in err.errors()
        ]
        return (
            jsonify(
                {
                    "error": {
                        "code": "VALIDATION_ERROR",
                        "message": errors[0]["message"] if errors else "Invalid request payload.",
                        "details": errors,
                    }
                }
            ),
            400,
        )

    @app.errorhandler(404)
    def _handle_not_found(_err):
        return jsonify({"error": {"code": "NOT_FOUND", "message": "Endpoint not found."}}), 404

    @app.errorhandler(405)
    def _handle_method_not_allowed(_err):
        return (
            jsonify({"error": {"code": "METHOD_NOT_ALLOWED", "message": "HTTP method not allowed."}}),
            405,
        )

    for blueprint in ALL_BLUEPRINTS:
        app.register_blueprint(blueprint)

    return app
