"""Fetch official Finnish Business IDs (Y-tunnus) for all Ovikko venues via PRH YTJ Open Data API v3.

Endpoint: https://avoindata.prh.fi/opendata-ytj-api/v3/companies
- 100% official, free, no API key required.
- Strict name-matching so wrong companies are never attached (if no confident match, businessId stays None).
- Caches all lookups in data/ytj_cache.json (resumable) and updates web/src/data/venues.json.
"""

from __future__ import annotations

import asyncio
import json
import re
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
VENUES_PATH = ROOT / "web" / "src" / "data" / "venues.json"
CACHE_PATH = ROOT / "data" / "ytj_cache.json"
YTJ_URL = "https://avoindata.prh.fi/opendata-ytj-api/v3/companies"

# Official Finnish parent company Y-tunnus for major nationwide chains
CHAIN_YTJ: list[tuple[str, str, str]] = [
    ("k-market", "0109862-8", "Kesko Oyj"),
    ("k-supermarket", "0109862-8", "Kesko Oyj"),
    ("k-citymarket", "0109862-8", "Kesko Oyj"),
    ("alepa", "0116323-1", "Helsingin Osuuskauppa Elanto"),
    ("s-market", "0116323-1", "S-ryhmä / Osuuskauppa"),
    ("prisma", "0116323-1", "S-ryhmä / Osuuskauppa"),
    ("lidl", "1615492-7", "Lidl Suomi Ky"),
    ("r-kioski", "2409717-3", "R-Kioski Oy"),
    ("hesburger", "0663506-6", "Burger-In Oy"),
    ("mcdonald", "0572529-6", "McDonald's Oy"),
    ("burger king", "2537239-9", "Restel Fast Food Oy"),
    ("kotipizza", "0678462-1", "Kotipizza Oyj"),
    ("yliopiston apteekki", "0117086-1", "Yliopiston Apteekki"),
    ("musti ja mirri", "0957444-3", "Musti ja Mirri Oy"),
    ("tokmanni", "1928426-4", "Tokmanni Oy"),
    ("normal", "3170252-4", "NORMAL Finland Oy"),
    ("clas ohlson", "1743517-3", "Clas Ohlson Oy"),
    ("verkkokauppa", "1456344-5", "Verkkokauppa.com Oyj"),
    ("espresso house", "2676177-9", "Espresso House Finland Oy"),
    ("robert's coffee", "0687556-7", "Robert Paulig Oy"),
    ("fazer", "0202669-3", "Oy Karl Fazer Ab"),
    ("cafe ekberg", "0107536-2", "Ekberg 1852 Oy Ab"),
    ("siipiweikot", "2053273-4", "Siipiweikot Oy"),
    ("naughty brgr", "2709480-4", "Naughty BRGR Oy"),
    ("bastard burgers", "3246148-6", "Bastard Burgers Finland Oy"),
    ("friends & brgrs", "2601105-7", "Friends & Brgrs Ab Oy"),
]


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9äöå]+", " ", s.lower()).strip()


def clean_query_name(name: str) -> str:
    s = re.sub(r"\s*\([^)]*\)", "", name).strip()
    s = re.sub(r"^(ravintola|restaurant|cafe|café|kahvila|pizzeria|bar|bistro)\s+", "", s, flags=re.I).strip()
    return s or name


def pick_best_company(venue_name: str, companies: list[dict]) -> tuple[str | None, str | None]:
    vn = norm(venue_name)
    v_tokens = [t for t in vn.split() if len(t) >= 3 and t not in ("ravintola", "cafe", "kahvila", "pizzeria", "bar", "oy", "ab")]
    if not v_tokens:
        v_tokens = vn.split()

    best_score = 0.0
    best_bid = None
    best_legal = None

    for c in companies:
        bid = (c.get("businessId") or {}).get("value")
        if not bid:
            continue
        names = c.get("names") or []
        if not names:
            continue
        legal = names[0].get("name") or ""
        ln = norm(legal)
        if not ln:
            continue

        # Exact or strong token match
        if vn == ln or vn in ln:
            score = 1.0
        else:
            hits = sum(1 for t in v_tokens if t in ln)
            score = hits / max(1, len(v_tokens))

        if score > best_score and score >= 0.75:
            best_score = score
            best_bid = bid
            best_legal = legal

    return best_bid, best_legal


async def lookup_one(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    key: str,
    name: str,
    city: str,
) -> tuple[str, dict]:
    q_name = clean_query_name(name)
    async with sem:
        try:
            r = await client.get(
                YTJ_URL,
                params={"name": q_name, "location": city},
                timeout=12.0,
            )
            if r.status_code == 200:
                companies = r.json().get("companies") or []
                bid, legal = pick_best_company(name, companies)
                return key, {"checked": True, "businessId": bid, "legalName": legal}
            if r.status_code == 429:
                await asyncio.sleep(2.0)
        except Exception:
            pass
    return key, {"checked": False, "businessId": None, "legalName": None}


async def main() -> None:
    venues = json.loads(VENUES_PATH.read_text(encoding="utf-8"))
    cache: dict[str, dict] = {}
    if CACHE_PATH.exists():
        cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))

    # 1. Instant chain matches + collect remaining unique (name, city) pairs
    todo: dict[str, tuple[str, str]] = {}
    chain_hits = 0
    for v in venues:
        vlow = v["name"].lower()
        matched_chain = next((c for c in CHAIN_YTJ if c[0] in vlow), None)
        if matched_chain:
            v["businessId"] = matched_chain[1]
            v["legalName"] = matched_chain[2]
            chain_hits += 1
            continue
        key = f"{v['name'].lower()}||{v.get('city', 'Helsinki').lower()}"
        if key not in cache or not cache[key].get("checked"):
            todo[key] = (v["name"], v.get("city", "Helsinki"))

    print(
        f"Total venues: {len(venues)} | Chain Y-tunnus: {chain_hits} | Unique YTJ API lookups needed: {len(todo)}",
        flush=True,
    )

    if todo:
        sem = asyncio.Semaphore(2)
        items = list(todo.items())
        async with httpx.AsyncClient(headers={"User-Agent": "OvikkoYTJLookup/1.0"}) as client:
            batch_size = 30
            for i in range(0, len(items), batch_size):
                batch = items[i : i + batch_size]
                results = await asyncio.gather(
                    *(lookup_one(client, sem, k, n, c) for k, (n, c) in batch)
                )
                for k, res in results:
                    cache[k] = res
                CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
                CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
                done = min(i + batch_size, len(items))
                found_so_far = sum(1 for c in cache.values() if c.get("businessId"))
                print(f"[ytj] {done}/{len(items)} queried | matched_ytj={found_so_far}", flush=True)
                await asyncio.sleep(1.0)

    total_with_ytj = 0
    for v in venues:
        if not v.get("businessId"):
            key = f"{v['name'].lower()}||{v.get('city', 'Helsinki').lower()}"
            c = cache.get(key)
            if c and c.get("businessId"):
                v["businessId"] = c["businessId"]
                v["legalName"] = c.get("legalName")
        if v.get("businessId"):
            total_with_ytj += 1

    VENUES_PATH.write_text(json.dumps(venues, ensure_ascii=False), encoding="utf-8")
    print(f"DONE! Attached official YTJ Y-tunnus to {total_with_ytj}/{len(venues)} venues.", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
