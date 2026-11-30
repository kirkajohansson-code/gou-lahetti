"""Gap analysis pipeline for Gou Helsinki: identify which venues are on Wolt vs. hot leads.

Methods implemented (zero scraping of Wolt):
- Method A: Inspect each venue's own public website for `wolt.com` links and direct ordering links.
- Method B (optional): Official Search API (`BRAVE_API_KEY` or `SERPER_API_KEY`) `site:wolt.com/fi/fin/helsinki`.
- Haversine (< 75m) + local Gemma 4 (`gemma4:26b`) entity matcher for ambiguous name pairs.

Usage:
    pipeline/.venv/bin/python pipeline/gap_analysis.py
"""

from __future__ import annotations

import json
import math
import os
import re
from pathlib import Path
from typing import Literal, Optional

import httpx
import ollama
from dotenv import load_dotenv
from pydantic import BaseModel

load_dotenv(Path(__file__).resolve().parent / ".env")

ROOT = Path(__file__).resolve().parent.parent
VENUES_DIR = ROOT / "data" / "venues"
WEB_SNAPSHOT = ROOT / "web" / "src" / "data" / "venues.json"

KNOWN_CHAINS = {
    "hesburger",
    "bastard burgers",
    "robert's coffee",
    "picnic",
    "k-market",
    "k-supermarket",
    "alepa",
    "s-market",
    "mcdonald's",
    "burger king",
    "subway",
    "espresso house",
}


class VenueMatchResult(BaseModel):
    same_venue: bool
    is_virtual_brand: bool
    confidence: float


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Distance in meters between two WGS84 points."""
    r = 6_371_000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def match_venues_with_gemma(
    name_a: str,
    address_a: str,
    name_b: str,
    address_b: str,
    model: str = "gemma4:26b",
) -> VenueMatchResult:
    """Ask local Gemma 4 whether two nearby (<75m) venues are the same business."""
    prompt = (
        f"Paikka A: {name_a}, {address_a}.\n"
        f"Paikka B: {name_b}, {address_b}.\n"
        f"Ovatko nämä sama ravintola/toimipaikka vai virtuaalibrändi? Vastaa JSON-skeemalla."
    )
    resp = ollama.chat(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        format=VenueMatchResult.model_json_schema(),
        think=False,
        options={"temperature": 0.1},
    )
    return VenueMatchResult.model_validate_json(resp["message"]["content"])


def check_own_website(url: str) -> tuple[bool, Optional[str], bool]:
    """Method A: Check venue's own public website for Wolt links & own ordering buttons.

    Returns (has_wolt_link, wolt_url, has_own_ordering).
    """
    try:
        r = httpx.get(
            url,
            follow_redirects=True,
            timeout=6.0,
            headers={"User-Agent": "GouHelsinkiDev/1.0"},
        )
        if r.status_code >= 400:
            return False, None, False
        html = r.text.lower()
        wolt_match = re.search(r"https?://[^\s\"'<>]*wolt\.com[^\s\"'<>]*", html)
        has_wolt = bool(wolt_match or "wolt.com" in html)
        wolt_url = wolt_match.group(0) if wolt_match else None
        has_own_order = any(
            kw in html
            for kw in ("tilaa verkosta", "tilaa nyt", "verkkokauppa", "order online", "takeaway")
        )
        return has_wolt, wolt_url, has_own_order
    except Exception:
        return False, None, False


def check_search_api(name: str) -> tuple[bool, Optional[str]]:
    """Method B: Official Search API `site:wolt.com/fi/fin/helsinki` check."""
    query = f'site:wolt.com/fi/fin/helsinki "{name}"'
    brave_key = os.getenv("BRAVE_API_KEY")
    if brave_key:
        try:
            r = httpx.get(
                "https://api.search.brave.com/res/v1/web/search",
                params={"q": query, "count": 2},
                headers={"X-Subscription-Token": brave_key, "Accept": "application/json"},
                timeout=8.0,
            )
            if r.status_code == 200:
                results = r.json().get("web", {}).get("results", [])
                if results:
                    return True, results[0]["url"]
        except Exception:
            pass

    serper_key = os.getenv("SERPER_API_KEY")
    if serper_key:
        try:
            r = httpx.post(
                "https://google.serper.dev/search",
                headers={"X-API-KEY": serper_key, "Content-Type": "application/json"},
                json={"q": query, "gl": "fi", "hl": "fi", "num": 2},
                timeout=8.0,
            )
            if r.status_code == 200:
                results = r.json().get("organic", [])
                if results:
                    return True, results[0]["link"]
        except Exception:
            pass

    return False, None


def classify_venue(venue: dict) -> dict:
    name_lower = venue["name"].strip().lower()
    website = venue.get("website")

    has_wolt = False
    wolt_url: Optional[str] = None
    has_own_ordering = False
    method = "heuristic"

    # Method A: inspect venue's own website if available
    if website:
        has_wolt, wolt_url, has_own_ordering = check_own_website(website)
        method = "website_check"

    # Method B: official search API if configured and not yet found
    if not has_wolt and (os.getenv("BRAVE_API_KEY") or os.getenv("SERPER_API_KEY")):
        found, url = check_search_api(venue["name"])
        if found:
            has_wolt = True
            wolt_url = url
            method = "search_api"

    # Known national chains are on Wolt
    if not has_wolt and any(chain in name_lower for chain in KNOWN_CHAINS):
        has_wolt = True
        method = "chain_registry"

    status: Literal["not_on_wolt", "wolt_and_own_site", "wolt_only"]
    if not has_wolt:
        status = "not_on_wolt"
    elif has_own_ordering:
        status = "wolt_and_own_site"
    else:
        status = "wolt_only"

    venue["woltStatus"] = status
    venue["woltCheckMethod"] = method
    venue["woltUrl"] = wolt_url
    venue["hasOwnOrdering"] = has_own_ordering
    return venue


def main() -> None:
    if not VENUES_DIR.exists():
        raise SystemExit("No data/venues/ directory found.")

    files = sorted(VENUES_DIR.glob("*.json"))
    venues: list[dict] = []
    counts = {"not_on_wolt": 0, "wolt_and_own_site": 0, "wolt_only": 0}

    print(f"Running Gap Analysis (Method A website check + Method B if configured) on {len(files)} venues...")
    for f in files:
        v = json.loads(f.read_text(encoding="utf-8"))
        v = classify_venue(v)
        f.write_text(json.dumps(v, ensure_ascii=False, indent=2), encoding="utf-8")
        counts[v["woltStatus"]] += 1
        venues.append(v)

    WEB_SNAPSHOT.write_text(json.dumps(venues, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"Done! Summary -> Ei Woltissa (kuumat liidit): {counts['not_on_wolt']}, "
        f"Woltissa + oma tilaus: {counts['wolt_and_own_site']}, "
        f"Woltissa / ketju: {counts['wolt_only']}"
    )


if __name__ == "__main__":
    main()
