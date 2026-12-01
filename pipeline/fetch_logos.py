"""Fetch official, unaltered logos for all Gou venues from their own domains.

Never redraws or alters trademarks. Uses:
1. Official OSM website URL (from data/osm_venues.json or venue.website)
2. Official Finnish chain domain mapping when OSM website is missing
3. Async homepage inspection for <link rel="apple-touch-icon"> / high-res icon
4. Fallback to Google Favicon sz=256 for verified official domains

Caches results per domain in data/logo_cache.json and updates web/src/data/venues.json.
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
CACHE_PATH = ROOT / "data" / "logo_cache.json"

CHAIN_DOMAINS: list[tuple[str, str]] = [
    ("k-supermarket", "k-ruoka.fi"),
    ("k-citymarket", "k-ruoka.fi"),
    ("k-market", "k-ruoka.fi"),
    ("alepa", "s-kaupat.fi"),
    ("s-market", "s-kaupat.fi"),
    ("prisma", "s-kaupat.fi"),
    ("lidl", "lidl.fi"),
    ("r-kioski", "r-kioski.fi"),
    ("kotipizza", "kotipizza.fi"),
    ("hesburger", "hesburger.fi"),
    ("mcdonald", "mcdonalds.com"),
    ("burger king", "burgerking.fi"),
    ("subway", "subway.fi"),
    ("kfc", "kfc.fi"),
    ("taco bell", "tacobell.fi"),
    ("espresso house", "espressohouse.com"),
    ("robert's coffee", "robertscoffee.com"),
    ("picnic", "picnic.fi"),
    ("jungle juice", "junglejuicebar.com"),
    ("fafa's", "fafas.fi"),
    ("friends & brgrs", "friendsandbrgrs.com"),
    ("naughty brgr", "naughtybrgr.com"),
    ("bastard burgers", "bastardburgers.com"),
    ("siipiweikot", "siipiweikot.fi"),
    ("yliopiston apteekki", "yliopistonapteekki.fi"),
    ("musti ja mirri", "mustijamirri.fi"),
    ("tokmanni", "tokmanni.fi"),
    ("normal", "normal.fi"),
    ("clas ohlson", "clasohlson.com"),
    ("fazer", "fazer.fi"),
    ("arnolds", "arnolds.fi"),
    ("cafe ekberg", "ekberg.fi"),
    ("starbucks", "starbucks.com"),
    ("waynes", "waynescoffee.fi"),
    ("pancho villa", "panchovilla.fi"),
    ("amarillo", "raflaamo.fi"),
    ("rosso", "raflaamo.fi"),
    ("chico's", "raflaamo.fi"),
    ("olearys", "olearys.fi"),
    ("o'learys", "olearys.fi"),
    ("hankosushi", "hankosushi.fi"),
    ("hanko aasia", "hankoaasia.fi"),
    ("luckiefun", "luckiefuns.com"),
    ("itsudemo", "itsudemo.fi"),
    ("pizza hut", "pizzahut.fi"),
    ("domino", "dominos.fi"),
    ("chalupa", "chalupa.fi"),
    ("momotoko", "momotoko.com"),
    ("boneless", "boneless.fi"),
    ("bites burgers", "bites.fi"),
    ("social burgerjoint", "burgerjoint.fi"),
    ("burger company", "burgercompany.fi"),
    ("elias döner", "eliasdoner.fi"),
    ("döner harju", "donerharju.fi"),
    ("k-rauta", "k-rauta.fi"),
    ("ikea", "ikea.com"),
    ("verkkokauppa", "verkkokauppa.com"),
    ("power", "power.fi"),
    ("gigantti", "gigantti.fi"),
    ("sokos", "sokos.fi"),
    ("stockmann", "stockmann.com"),
    ("interflora", "interflora.fi"),
]

ICON_RE = re.compile(
    r'<link[^>]+rel=["\']([^"\']*icon[^"\']*)["\'][^>]*href=["\']([^"\']+)["\']|'
    r'<link[^>]+href=["\']([^"\']+)["\'][^>]*rel=["\']([^"\']*icon[^"\']*)["\']',
    re.IGNORECASE,
)


def extract_domain(url: str) -> str | None:
    if not url:
        return None
    u = url.strip()
    if not u.startswith(("http://", "https://")):
        u = "https://" + u
    try:
        host = urlparse(u).netloc.lower()
        if host.startswith("www."):
            host = host[4:]
        if "." in host and len(host) > 3 and "facebook.com" not in host and "instagram.com" not in host:
            return host
    except Exception:
        return None
    return None


def resolve_domain(venue: dict, osm_websites: dict[str, str]) -> str | None:
    vid = venue.get("id", "")
    vname = (venue.get("name") or "").lower()
    for raw_url in (venue.get("website"), osm_websites.get(vid), osm_websites.get(vname)):
        d = extract_domain(raw_url or "")
        if d:
            return d
    for key, dom in CHAIN_DOMAINS:
        if key in vname:
            return dom
    return None


async def fetch_domain_logo(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    domain: str,
) -> str:
    fallback = f"https://www.google.com/s2/favicons?domain={domain}&sz=256"
    async with sem:
        try:
            resp = await client.get(
                f"https://{domain}",
                follow_redirects=True,
                timeout=5.0,
            )
            if resp.status_code < 400 and resp.text:
                best_apple = None
                best_icon = None
                for m in ICON_RE.finditer(resp.text[:50000]):
                    rel = (m.group(1) or m.group(4) or "").lower()
                    href = (m.group(2) or m.group(3) or "").strip()
                    if not href or href.startswith("data:"):
                        continue
                    abs_url = urljoin(str(resp.url), href)
                    if "apple-touch-icon" in rel:
                        best_apple = abs_url
                        break
                    if "icon" in rel and not best_icon:
                        best_icon = abs_url
                candidate = best_apple or best_icon
                if candidate:
                    check = await client.head(candidate, follow_redirects=True, timeout=4.0)
                    ctype = (check.headers.get("content-type") or "").lower()
                    if check.status_code < 400 and ("image" in ctype or candidate.endswith((".png", ".svg", ".webp", ".jpg", ".ico"))):
                        return candidate
        except Exception:
            pass
    return fallback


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

    cache: dict[str, str] = {}
    if CACHE_PATH.exists():
        cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))

    venue_domains: dict[int, str] = {}
    missing_domains: set[str] = set()
    for idx, v in enumerate(venues):
        dom = resolve_domain(v, osm_websites)
        if dom:
            venue_domains[idx] = dom
            if dom not in cache:
                missing_domains.add(dom)

    print(f"Total venues: {len(venues)} | Matched domains: {len(venue_domains)} | New domains to fetch: {len(missing_domains)}")

    if missing_domains:
        sem = asyncio.Semaphore(25)
        headers = {"User-Agent": "Mozilla/5.0 (compatible; GouLogoBot/1.0)"}
        async with httpx.AsyncClient(headers=headers, verify=False) as client:
            tasks = {
                dom: asyncio.create_task(fetch_domain_logo(client, sem, dom))
                for dom in sorted(missing_domains)
            }
            for dom, task in tasks.items():
                cache[dom] = await task

        CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
        CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")

    updated = 0
    for idx, dom in venue_domains.items():
        logo = cache.get(dom)
        if logo:
            venues[idx]["logoUrl"] = logo
            updated += 1

    VENUES_PATH.write_text(json.dumps(venues, ensure_ascii=False), encoding="utf-8")
    print(f"Done! Attached official unaltered logoUrl to {updated}/{len(venues)} venues.")


if __name__ == "__main__":
    asyncio.run(main())
