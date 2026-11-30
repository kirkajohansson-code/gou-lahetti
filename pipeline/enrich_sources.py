"""Official API enrichment for Gou Helsinki venues.

Supports:
1. Ruokavirasto Oiva open registry CSV import (official Finnish food establishments).
2. Google Places API (New) enrichment (phone, website, rating, opening hours).
3. Official Search API `site:` lookup via Brave Search API or Serper API
   (checks search engine index without making requests to target sites).

Usage:
    pipeline/.venv/bin/python pipeline/enrich_sources.py --limit 10
"""

from __future__ import annotations

import argparse
import csv
import json
import os
from pathlib import Path
from typing import Optional

import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")

ROOT = Path(__file__).resolve().parent.parent
RAW_PATH = ROOT / "data" / "osm_helsinki_raw.json"
ENRICHED_PATH = ROOT / "data" / "helsinki_enriched.json"


def import_oiva_csv(csv_path: Path, city_filter: str = "HELSINKI", limit: int = 100) -> list[dict]:
    """Parse Ruokavirasto Oiva open data CSV for a given municipality."""
    records: list[dict] = []
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f, delimiter=";")
        for row in reader:
            city = (row.get("Kunta") or row.get("kunta") or "").strip().upper()
            if city_filter and city != city_filter.upper():
                continue
            name = (row.get("Kohde") or row.get("kohde") or "").strip()
            address = (row.get("Osoite") or row.get("osoite") or "").strip()
            postal = (row.get("Postinumero") or row.get("postinumero") or "00100").strip()
            if not name:
                continue
            records.append(
                {
                    "name": name,
                    "address": address,
                    "postalCode": postal,
                    "city": "Helsinki",
                    "oivaGrade": row.get("Arvosana") or row.get("arvosana"),
                    "source": "oiva",
                }
            )
            if len(records) >= limit:
                break
    return records


def enrich_with_google_places(name: str, address: str) -> Optional[dict]:
    """Query Google Places API (New) Text Search for official website, phone & rating."""
    api_key = os.getenv("GOOGLE_PLACES_API_KEY")
    if not api_key:
        return None

    r = httpx.post(
        "https://places.googleapis.com/v1/places:searchText",
        headers={
            "X-Goog-Api-Key": api_key,
            "X-Goog-FieldMask": (
                "places.displayName,places.formattedAddress,places.websiteUri,"
                "places.nationalPhoneNumber,places.rating,places.userRatingCount,"
                "places.regularOpeningHours.weekdayDescriptions"
            ),
        },
        json={"textQuery": f"{name}, {address}, Helsinki"},
        timeout=10.0,
    )
    if r.status_code != 200:
        return None
    places = r.json().get("places", [])
    if not places:
        return None
    p = places[0]
    hours = (p.get("regularOpeningHours") or {}).get("weekdayDescriptions")
    return {
        "website": p.get("websiteUri"),
        "phone": p.get("nationalPhoneNumber"),
        "googleRating": p.get("rating"),
        "googleReviewCount": p.get("userRatingCount"),
        "openingHoursRaw": " | ".join(hours) if hours else None,
    }


def check_search_index(name: str, site_domain: str = "wolt.com/fi/fin/helsinki") -> Optional[dict]:
    """Check official search engine index via Brave Search API or Serper API (`site:` query)."""
    query = f'site:{site_domain} "{name}"'

    brave_key = os.getenv("BRAVE_API_KEY")
    if brave_key:
        r = httpx.get(
            "https://api.search.brave.com/res/v1/web/search",
            params={"q": query, "count": 3},
            headers={"X-Subscription-Token": brave_key, "Accept": "application/json"},
            timeout=10.0,
        )
        if r.status_code == 200:
            results = r.json().get("web", {}).get("results", [])
            return {
                "indexed": len(results) > 0,
                "topUrl": results[0]["url"] if results else None,
                "provider": "brave",
            }

    serper_key = os.getenv("SERPER_API_KEY")
    if serper_key:
        r = httpx.post(
            "https://google.serper.dev/search",
            headers={"X-API-KEY": serper_key, "Content-Type": "application/json"},
            json={"q": query, "gl": "fi", "hl": "fi", "num": 3},
            timeout=10.0,
        )
        if r.status_code == 200:
            results = r.json().get("organic", [])
            return {
                "indexed": len(results) > 0,
                "topUrl": results[0]["link"] if results else None,
                "provider": "serper",
            }

    return None


def main() -> None:
    parser = argparse.ArgumentParser(description="Enrich Helsinki venues using official APIs")
    parser.add_argument("--limit", type=int, default=10, help="Number of venues to enrich")
    parser.add_argument("--max-places-calls", type=int, default=50, help="Hard cap on Google Places API calls")
    parser.add_argument("--oiva-csv", type=Path, default=None, help="Optional Ruokavirasto Oiva CSV file")
    args = parser.parse_args()

    if args.oiva_csv and args.oiva_csv.exists():
        venues = import_oiva_csv(args.oiva_csv, limit=args.limit)
        print(f"Loaded {len(venues)} venues from Oiva CSV")
    else:
        if not RAW_PATH.exists():
            raise SystemExit(f"Missing {RAW_PATH}. Run overpass_fetch.py first.")
        venues = json.loads(RAW_PATH.read_text(encoding="utf-8"))[: args.limit]

    has_places = bool(os.getenv("GOOGLE_PLACES_API_KEY"))
    has_search = bool(os.getenv("BRAVE_API_KEY") or os.getenv("SERPER_API_KEY"))
    print(f"Enriching {len(venues)} venues (Google Places: {has_places}, Search API: {has_search})...")

    places_calls = 0
    for v in venues:
        if has_places and places_calls < args.max_places_calls:
            places_info = enrich_with_google_places(v["name"], v.get("address", ""))
            places_calls += 1
            if places_info:
                v.update({k: val for k, val in places_info.items() if val is not None})
        if has_search:
            idx_info = check_search_index(v["name"])
            if idx_info:
                v["marketplaceIndex"] = idx_info

    ENRICHED_PATH.write_text(json.dumps(venues, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved enriched registry to {ENRICHED_PATH}")


if __name__ == "__main__":
    main()
