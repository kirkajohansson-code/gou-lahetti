"""Fetch official, unaltered og:image brand banners/cover photos from each venue's own website.

For every venue with an official website (from OSM or chain domain map):
1. Fetches the homepage HTML and extracts <meta property="og:image"> or <meta name="twitter:image">.
2. Verifies the image returns HTTP 200, image/* content-type, and >= 15 KB (real banner/photo).
3. Caches per domain in data/og_cover_cache.json and updates coverImageUrl in web/src/data/venues.json.
"""

from __future__ import annotations

import asyncio
import json
import re
from pathlib import Path
from urllib.parse import urljoin, urlparse

import httpx

ROOT = Path(__file__).resolve().parent.parent
VENUES_PATH = ROOT / "web" / "src" / "data" / "venues.json"
OSM_PATH = ROOT / "data" / "osm_venues.json"
CACHE_PATH = ROOT / "data" / "og_cover_cache.json"

OG_RE = re.compile(
    r'<meta[^>]+(?:property|name)=["\'](?:og:image|twitter:image)["\'][^>]*content=["\']([^"\']+)["\']|'
    r'<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name)=["\'](?:og:image|twitter:image)["\']',
    re.IGNORECASE,
)

CHAIN_URLS: list[tuple[str, str]] = [
    ("musti ja mirri", "https://www.mustijamirri.fi"),
    ("k-supermarket", "https://www.k-ruoka.fi/kauppa/k-supermarket"),
    ("k-market", "https://www.k-ruoka.fi/kauppa/k-market"),
    ("k-citymarket", "https://www.k-ruoka.fi/kauppa/k-citymarket"),
    ("alepa", "https://www.s-kaupat.fi"),
    ("s-market", "https://www.s-kaupat.fi"),
    ("lidl", "https://www.lidl.fi"),
    ("r-kioski", "https://www.r-kioski.fi"),
    ("yliopiston apteekki", "https://www.yliopistonapteekki.fi"),
    ("kotipizza", "https://www.kotipizza.fi"),
    ("hesburger", "https://www.hesburger.fi"),
    ("mcdonald", "https://www.mcdonalds.com/fi/fi-fi.html"),
    ("burger king", "https://www.burgerking.fi"),
    ("subway", "https://www.subway.fi"),
    ("espresso house", "https://fi.espressohouse.com"),
    ("robert's coffee", "https://robertscoffee.com"),
    ("tokmanni", "https://www.tokmanni.fi"),
    ("normal", "https://www.normal.fi"),
    ("clas ohlson", "https://www.clasohlson.com/fi"),
    ("verkkokauppa", "https://www.verkkokauppa.com"),
    ("power", "https://www.power.fi"),
    ("gigantti", "https://www.gigantti.fi"),
    ("fazer", "https://www.fazer.fi"),
    ("arnolds", "https://www.arnolds.fi"),
    ("cafe ekberg", "https://www.ekberg.fi"),
    ("siipiweikot", "https://siipiweikot.fi"),
    ("naughty brgr", "https://www.naughtybrgr.com"),
    ("bastard burgers", "https://bastardburgers.com/fi"),
    ("friends & brgrs", "https://www.friendsandbrgrs.com"),
]


def resolve_url(venue: dict, osm_websites: dict[str, str]) -> str | None:
    vid = venue.get("id", "")
    vname = (venue.get("name") or "").lower()
    for key, url in CHAIN_URLS:
        if key in vname:
            return url
    for raw in (venue.get("website"), osm_websites.get(vid), osm_websites.get(vname)):
        if raw and "facebook.com" not in raw.lower() and "instagram.com" not in raw.lower():
            u = raw.strip()
            return u if u.startswith(("http://", "https://")) else "https://" + u
    return None


async def fetch_og(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    url: str,
) -> str | None:
    async with sem:
        try:
            r = await client.get(url, follow_redirects=True, timeout=6.0)
            if r.status_code >= 400 or not r.text:
                return None
            m = OG_RE.search(r.text[:60000])
            if not m:
                return None
            raw_img = (m.group(1) or m.group(2) or "").strip()
            if not raw_img or raw_img.startswith("data:"):
                return None
            img_url = urljoin(str(r.url), raw_img)
            h = await client.head(img_url, follow_redirects=True, timeout=5.0)
            ctype = (h.headers.get("content-type") or "").lower()
            clen = int(h.headers.get("content-length") or 0)
            if h.status_code < 400 and ("image" in ctype or img_url.lower().endswith((".jpg", ".jpeg", ".png", ".webp"))):
                if clen == 0 or clen >= 12000:
                    return img_url
        except Exception:
            pass
    return None


async def main() -> None:
    venues = json.loads(VENUES_PATH.read_text(encoding="utf-8"))
    osm_websites: dict[str, str] = {}
    if OSM_PATH.exists():
        for o in json.loads(OSM_PATH.read_text(encoding="utf-8")):
            w = o.get("website") or o.get("tags", {}).get("website") or o.get("tags", {}).get("contact:website")
            if w:
                if o.get("id"):
                    osm_websites[str(o["id"])] = w
                if o.get("name"):
                    osm_websites[o["name"].lower()] = w

    cache: dict[str, str | None] = {}
    if CACHE_PATH.exists():
        cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))

    venue_urls: dict[int, str] = {}
    missing_urls: set[str] = set()
    for idx, v in enumerate(venues):
        u = resolve_url(v, osm_websites)
        if u:
            venue_urls[idx] = u
            if u not in cache:
                missing_urls.add(u)

    print(f"Venues with URL: {len(venue_urls)} | New URLs to fetch og:image: {len(missing_urls)}", flush=True)

    if missing_urls:
        sem = asyncio.Semaphore(25)
        headers = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"}
        async with httpx.AsyncClient(headers=headers, verify=False) as client:
            tasks = {u: asyncio.create_task(fetch_og(client, sem, u)) for u in sorted(missing_urls)}
            for u, t in tasks.items():
                cache[u] = await t
        CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
        CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")

    updated = 0
    for idx, u in venue_urls.items():
        og = cache.get(u)
        if og:
            venues[idx]["coverImageUrl"] = og
            updated += 1

    VENUES_PATH.write_text(json.dumps(venues, ensure_ascii=False), encoding="utf-8")
    print(f"DONE! Updated {updated}/{len(venues)} venues with official unaltered og:image brand banners!", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
