"""Refresh menu item images using Unsplash API with query caching & rate-limit safety.

Usage:
    pipeline/.venv/bin/python pipeline/refresh_images.py --max-requests 45
"""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

import httpx
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / "pipeline" / ".env")

VENUES_DIR = ROOT / "data" / "venues"
WEB_SNAPSHOT = ROOT / "web" / "src" / "data" / "venues.json"
CACHE_PATH = ROOT / "data" / "unsplash_cache.json"

PRIORITY_SLUGS = [
    "hesburger",
    "mcdonalds-kamppi",
    "burger-king-rautatientori",
    "bastard-burgers",
    "naughty-brgr-iso-omena",
    "siipiweikot-tampella",
    "cafe-ekberg",
    "haru-sushi",
]


def main() -> None:
    parser = argparse.ArgumentParser(description="Refresh venue item images via Unsplash API")
    parser.add_argument("--max-requests", type=int, default=45, help="Max Unsplash API calls per run")
    args = parser.parse_args()

    api_key = os.getenv("UNSPLASH_ACCESS_KEY")
    if not api_key:
        raise SystemExit("UNSPLASH_ACCESS_KEY missing in pipeline/.env")

    cache: dict[str, str] = {}
    if CACHE_PATH.exists():
        cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))

    files = sorted(VENUES_DIR.glob("*.json"))
    venues = [json.loads(f.read_text(encoding="utf-8")) for f in files]

    # Put priority venues first
    def sort_key(v: dict) -> tuple[int, str]:
        slug = v.get("slug", "")
        for idx, p in enumerate(PRIORITY_SLUGS):
            if slug.startswith(p):
                return (idx, slug)
        return (999, slug)

    venues.sort(key=sort_key)

    requests_made = 0
    updated_items = 0

    with httpx.Client(timeout=10.0) as client:
        def fetch_photo(query: str) -> str | None:
            nonlocal requests_made
            q = query.strip().lower()
            if not q:
                return None
            if q in cache:
                return cache[q]
            if requests_made >= args.max_requests:
                return None
            try:
                r = client.get(
                    "https://api.unsplash.com/search/photos",
                    params={"query": q, "per_page": 1, "orientation": "landscape"},
                    headers={"Authorization": f"Client-ID {api_key}"},
                )
                requests_made += 1
                if r.status_code == 200:
                    results = r.json().get("results", [])
                    if results:
                        url = results[0]["urls"]["regular"]
                        cache[q] = url
                        return url
                elif r.status_code == 403:
                    print("Unsplash rate limit reached, stopping API calls.")
                    requests_made = args.max_requests
            except Exception as exc:
                print(f"Error for '{q}': {exc}")
            return None

        for v in venues:
            changed = False
            cover_q = v.get("coverImageSearchQuery") or f"{v.get('name', '')} food restaurant"
            cover_url = fetch_photo(cover_q)
            if cover_url and v.get("coverImageUrl") != cover_url:
                v["coverImageUrl"] = cover_url
                changed = True
                updated_items += 1

            for cat in v.get("categories", []):
                for item in cat.get("items", []):
                    q = (item.get("imageSearchQuery") or item.get("nameEn") or "").strip().lower()
                    url = fetch_photo(q)
                    if url and item.get("imageUrl") != url:
                        item["imageUrl"] = url
                        changed = True
                        updated_items += 1

            if changed:
                out_file = VENUES_DIR / f"{v['id']}.json"
                out_file.write_text(json.dumps(v, ensure_ascii=False, indent=2), encoding="utf-8")

    CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")

    # Re-export sorted snapshot
    all_v = [json.loads(f.read_text(encoding="utf-8")) for f in sorted(VENUES_DIR.glob("*.json"))]
    WEB_SNAPSHOT.write_text(json.dumps(all_v, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Done! Made {requests_made} Unsplash API calls, updated {updated_items} item images.")


if __name__ == "__main__":
    main()
