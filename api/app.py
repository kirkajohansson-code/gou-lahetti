"""Honkio-compatible Flask API entrypoint for Gou Lähetti.

Run locally:
    cd api && python3 app.py
"""

from __future__ import annotations

import os
from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS

load_dotenv()

from auth import auth_bp  # noqa: E402
from couriers import couriers_bp  # noqa: E402
from db import db  # noqa: E402
from orders import orders_bp  # noqa: E402
from venues import venues_bp  # noqa: E402


def create_app() -> Flask:
    app = Flask(__name__)
    CORS(
        app,
        supports_credentials=True,
        origins=[
            "http://localhost:3000",
            "https://gou-lahetti-fi.web.app",
            "https://gou-lahetti-fi.firebaseapp.com",
        ],
    )

    app.register_blueprint(auth_bp)
    app.register_blueprint(venues_bp)
    app.register_blueprint(orders_bp)
    app.register_blueprint(couriers_bp)

    @app.get("/health")
    def health():
        return jsonify({"ok": True, "db": db.backend})

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("PORT", "5050"))
    app.run(host="0.0.0.0", port=port, debug=True)
