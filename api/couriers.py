"""Couriers microservice: Y-tunnuskuriiri onboarding & management."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from flask import Blueprint, jsonify, request

from auth import require_auth
from db import db

couriers_bp = Blueprint("couriers", __name__, url_prefix="/api/couriers")


@couriers_bp.post("/apply")
def apply_courier() -> Any:
    body = request.get_json(silent=True) or {}
    if not body.get("fullName") or not body.get("email"):
        return jsonify({"error": "fullName and email are required"}), 400

    doc = {
        "id": f"cour-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        "fullName": str(body["fullName"]).strip(),
        "email": str(body["email"]).strip().lower(),
        "phone": str(body.get("phone", "")).strip(),
        "businessId": str(body.get("businessId", "")).strip(),  # Y-tunnus
        "vatRegistered": bool(body.get("vatRegistered", False)),  # True=25.5%, False=0%
        "city": str(body.get("city", "Helsinki")).strip(),
        "vehicle": body.get("vehicle", "bike"),
        "status": "pending",
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    db.collection("couriers").insert_one(doc)
    doc.pop("_id", None)
    return jsonify(doc), 201


@couriers_bp.get("")
@require_auth
def list_couriers() -> Any:
    docs = list(db.collection("couriers").find())
    for d in docs:
        d.pop("_id", None)
    return jsonify({"couriers": docs})
