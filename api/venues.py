"""Venues catalog microservice (read-only public endpoints)."""

from __future__ import annotations

from typing import Any
from flask import Blueprint, jsonify, request

from db import db

venues_bp = Blueprint("venues", __name__, url_prefix="/api/venues")


@venues_bp.get("")
def list_venues() -> Any:
    city = request.args.get("city")
    query = {"city": city} if city else None
    docs = list(db.collection("venues").find(query))
    for d in docs:
        d.pop("_id", None)
    return jsonify({"venues": docs, "count": len(docs)})


@venues_bp.get("/<slug>")
def get_venue(slug: str) -> Any:
    doc = db.collection("venues").find_one({"slug": slug})
    if not doc:
        return jsonify({"error": "Venue not found"}), 404
    doc.pop("_id", None)
    return jsonify(doc)
