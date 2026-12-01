"""Orders microservice: all writes go through API with user_id strictly from JWT token."""

from __future__ import annotations

from datetime import datetime, timezone
import random
from typing import Any
from flask import Blueprint, g, jsonify, request

from auth import require_auth
from db import db

orders_bp = Blueprint("orders", __name__, url_prefix="/api/orders")


@orders_bp.get("")
@require_auth
def list_my_orders() -> Any:
    docs = list(db.collection("orders").find({"userId": g.user_id}))
    for d in docs:
        d.pop("_id", None)
    return jsonify({"orders": docs})


@orders_bp.post("")
@require_auth
def create_order() -> Any:
    body = request.get_json(silent=True) or {}
    items = body.get("items")
    if not isinstance(items, list) or len(items) == 0:
        return jsonify({"error": "Order must contain at least one item"}), 400
    if not body.get("venueId") or not body.get("deliveryAddress"):
        return jsonify({"error": "venueId and deliveryAddress are required"}), 400

    code = f"#{random.choice('ABCDEFGHJKLMNPQRSTUVWXYZ')}{random.randint(10, 99)}"
    order_doc = {
        "id": f"ord-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        "code": code,
        "userId": g.user_id,  # Always from verified JWT token, never from body!
        "venueId": body["venueId"],
        "venueName": body.get("venueName", ""),
        "items": items,
        "subtotalCents": int(body.get("subtotalCents", 0)),
        "deliveryFeeCents": int(body.get("deliveryFeeCents", 0)),
        "serviceFeeCents": int(body.get("serviceFeeCents", 0)),
        "totalCents": int(body.get("totalCents", 0)),
        "deliveryAddress": str(body["deliveryAddress"]).strip(),
        "deliveryNotes": str(body.get("deliveryNotes", "")).strip(),
        "paymentMethod": body.get("paymentMethod", "card"),
        "status": "received",
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    db.collection("orders").insert_one(order_doc)
    order_doc.pop("_id", None)
    return jsonify(order_doc), 201
