"""Venues catalog & menu REST microservice (public endpoints).

Supports MongoDB (Honkio) with automatic local fallback to web/src/data/venues.json
when MongoDB has not been seeded yet.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import httpx
from flask import Blueprint, jsonify, request

from db import db

venues_bp = Blueprint("venues", __name__, url_prefix="/api/venues")

_LOCAL_VENUES_PATH = Path(__file__).resolve().parent.parent / "web" / "src" / "data" / "venues.json"
_LOCAL_CACHE: list[dict[str, Any]] | None = None


def _get_local_venues() -> list[dict[str, Any]]:
    global _LOCAL_CACHE
    if _LOCAL_CACHE is None and _LOCAL_VENUES_PATH.exists():
        _LOCAL_CACHE = json.loads(_LOCAL_VENUES_PATH.read_text(encoding="utf-8"))
    return _LOCAL_CACHE or []


def _find_venue_by_slug(slug: str) -> dict[str, Any] | None:
    doc = db.collection("venues").find_one({"slug": slug})
    if doc:
        doc.pop("_id", None)
        return doc
    for v in _get_local_venues():
        if v.get("slug") == slug or v.get("id") == slug:
            return v
    return None


def _format_menu_item(item: dict[str, Any]) -> dict[str, Any]:
    price_cents = int(item.get("priceCents") or 0)
    option_groups = []
    for g in item.get("optionGroups") or []:
        options = []
        for o in g.get("options") or []:
            delta_cents = int(o.get("priceDeltaCents") or 0)
            options.append(
                {
                    "id": o.get("id"),
                    "nameFi": o.get("nameFi"),
                    "nameEn": o.get("nameEn"),
                    "priceDeltaCents": delta_cents,
                    "priceDeltaEur": round(delta_cents / 100.0, 2),
                    "isDefault": bool(o.get("isDefault", False)),
                }
            )
        option_groups.append(
            {
                "id": g.get("id"),
                "nameFi": g.get("nameFi"),
                "nameEn": g.get("nameEn"),
                "minSelect": int(g.get("minSelect") or 0),
                "maxSelect": int(g.get("maxSelect") or 1),
                "options": options,
            }
        )

    return {
        "id": item.get("id"),
        "nameFi": item.get("nameFi"),
        "nameEn": item.get("nameEn"),
        "descriptionFi": item.get("descriptionFi"),
        "descriptionEn": item.get("descriptionEn"),
        "priceCents": price_cents,
        "priceEur": round(price_cents / 100.0, 2),
        "vatRate": item.get("vatRate", 13.5),
        "isPopular": bool(item.get("isPopular", False)),
        "isAvailable": bool(item.get("isAvailable", True)),
        "dietaryTags": item.get("dietaryTags") or [],
        "imageUrl": item.get("imageUrl"),
        "optionGroups": option_groups,
    }


@venues_bp.get("")
def list_venues() -> Any:
    city = request.args.get("city")
    query = {"city": city} if city else None
    docs = list(db.collection("venues").find(query))
    if not docs:
        docs = [
            v
            for v in _get_local_venues()
            if not city or (v.get("city") or "").lower() == city.lower()
        ]
    for d in docs:
        d.pop("_id", None)
    return jsonify({"venues": docs, "count": len(docs)})


@venues_bp.get("/prh")
def lookup_prh() -> Any:
    """Lookup Finnish companies from local PRH YTJ SQLite (466k+ companies, <1ms) with live API fallback."""
    q = (request.args.get("q") or "").strip()
    if len(q) < 2:
        return jsonify({"companies": []})

    sqlite_path = Path(__file__).resolve().parent.parent / "data" / "prh_companies.sqlite"
    if sqlite_path.exists():
        import sqlite3
        conn = sqlite3.connect(sqlite_path)
        cur = conn.cursor()
        if re.match(r"^\d{7}-\d$", q):
            rows = cur.execute(
                "SELECT business_id, legal_name, street, postal_code, city, website FROM companies WHERE business_id = ? LIMIT 8",
                (q,),
            ).fetchall()
        else:
            low = q.lower()
            rows = cur.execute(
                "SELECT business_id, legal_name, street, postal_code, city, website FROM companies WHERE legal_name_lower LIKE ? ORDER BY length(legal_name) ASC LIMIT 8",
                (low + "%",),
            ).fetchall()
            if not rows:
                rows = cur.execute(
                    "SELECT business_id, legal_name, street, postal_code, city, website FROM companies WHERE legal_name_lower LIKE ? ORDER BY length(legal_name) ASC LIMIT 8",
                    ("%" + low + "%",),
                ).fetchall()
        conn.close()
        out = [
            {
                "businessId": r[0],
                "legalName": r[1],
                "street": r[2] or "",
                "postalCode": r[3] or "",
                "city": r[4] or "",
                "website": r[5] or "",
            }
            for r in rows
        ]
        return jsonify({"companies": out, "source": "local_prh_sqlite"})

    params = {"businessId": q} if re.match(r"^\d{7}-\d$", q) else {"name": q}
    try:
        r = httpx.get(
            "https://avoindata.prh.fi/opendata-ytj-api/v3/companies",
            params=params,
            headers={"Accept": "application/json", "User-Agent": "OvikkoPRHProxy/1.0"},
            timeout=10.0,
        )
        if r.status_code != 200:
            return jsonify({"companies": [], "status": r.status_code}), 502
        return jsonify(r.json())
    except Exception as exc:
        return jsonify({"error": str(exc), "companies": []}), 502


@venues_bp.post("/import-url")
def import_menu_from_url() -> Any:
    """Render a restaurant's JS website with Playwright + Groq/Gemma 4 and return real dishes & photos."""
    body = request.get_json(silent=True) or {}
    url = (body.get("url") or "").strip()
    if not url:
        return jsonify({"error": "url is required"}), 400
    try:
        import sys
        pipeline_dir = str(Path(__file__).resolve().parent.parent / "pipeline")
        if pipeline_dir not in sys.path:
            sys.path.insert(0, pipeline_dir)
        from fetch_js_menu import extract_menu_from_url

        result = extract_menu_from_url(url)
        return jsonify(result)
    except Exception as exc:
        return jsonify({"error": str(exc), "menuFound": False, "dishes": []}), 502


@venues_bp.get("/<slug>")
def get_venue(slug: str) -> Any:
    doc = _find_venue_by_slug(slug)
    if not doc:
        return jsonify({"error": "Venue not found"}), 404
    return jsonify(doc)


@venues_bp.get("/<slug>/menu")
def get_venue_menu(slug: str) -> Any:
    """Return a single restaurant's full menu, option groups (toppings/removals), and prices."""
    venue = _find_venue_by_slug(slug)
    if not venue:
        return jsonify({"error": "Venue not found"}), 404

    available_only = request.args.get("available_only", "false").lower() == "true"

    categories = []
    total_items = 0
    for cat in venue.get("categories") or []:
        raw_items = cat.get("items") or []
        if available_only:
            raw_items = [it for it in raw_items if it.get("isAvailable", True)]
        formatted_items = [_format_menu_item(it) for it in raw_items]
        total_items += len(formatted_items)
        categories.append(
            {
                "id": cat.get("id"),
                "nameFi": cat.get("nameFi"),
                "nameEn": cat.get("nameEn"),
                "descriptionFi": cat.get("descriptionFi"),
                "sortOrder": cat.get("sortOrder", 0),
                "items": formatted_items,
            }
        )

    return jsonify(
        {
            "venueId": venue.get("id"),
            "slug": venue.get("slug"),
            "name": venue.get("name"),
            "businessId": venue.get("businessId"),
            "legalName": venue.get("legalName"),
            "city": venue.get("city"),
            "currency": "EUR",
            "menuSource": venue.get("menuSource", "draft"),
            "totalItems": total_items,
            "categories": categories,
        }
    )


@venues_bp.get("/<slug>/items/<item_id>")
def get_venue_menu_item(slug: str, item_id: str) -> Any:
    """Return a single dish with its full toppings/removals option groups and prices."""
    venue = _find_venue_by_slug(slug)
    if not venue:
        return jsonify({"error": "Venue not found"}), 404

    for cat in venue.get("categories") or []:
        for it in cat.get("items") or []:
            if it.get("id") == item_id:
                return jsonify(
                    {
                        "venueId": venue.get("id"),
                        "venueSlug": venue.get("slug"),
                        "venueName": venue.get("name"),
                        "categoryNameFi": cat.get("nameFi"),
                        "currency": "EUR",
                        "item": _format_menu_item(it),
                    }
                )

    return jsonify({"error": "Menu item not found"}), 404
