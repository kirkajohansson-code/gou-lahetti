"""Verify Wolt presence for all 1,718 Gou venues via Serper.dev Google Search API.

Factual & resumable:
- Queries Serper.dev (`site:wolt.com "<name>" <city>`) with 15 concurrent requests.
- Caches every venue result in data/serper_wolt_cache.json so credits are never wasted.
- Updates woltStatus and sets woltCheckMethod = "search_api" in web/src/data/venues.json.
"""

from __future__ import annotations

import asyncio
import json
import os
import re
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
ENV_PATH = ROOT / "pipeline" / ".env"
VENUES_PATH = ROOT / "web" / "src" / "data" / "venues.json"
CACHE_PATH = ROOT / "data" / "serper_wolt_cache.json"


def load_env() -> None:
    if not ENV_PATH.exists():
        return
    for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def normalize(s: str) -> str:
    return re.sub(r"[^a-z0-9äöå]+", " ", s.lower()).strip()


def match_wolt_result(venue_name: str, organic: list[dict]) -> str | None:
    v_tokens = [t for t in normalize(venue_name).split() if len(t) >= 3]
    if not v_tokens:
        v_tokens = normalize(venue_name).split()
    for item in organic[:5]:
        link = (item.get("link") or "").lower()
        title = normalize(item.get("title") or "")
        if "wolt.com/" not in link:
            continue
        if "/restaurant/" not in link and "/venue/" not in link:
            continue
        # Require at least one strong token match (or majority for multi-word names)
        hits = sum(1 for t in v_tokens if t in title or t in link)
        needed = 1 if len(v_tokens) <= 2 else max(2, len(v_tokens) // 2)
        if hits >= needed:
            return item.get("link")
    return None


async def check_one(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    api_key: str,
    venue: dict,
) -> tuple[str, dict]:
    vid = venue["id"]
    name = venue["name"]
    city = venue.get("city", "Helsinki")
    query = f'site:wolt.com "{name}" {city}'
    async with sem:
        try:
            r = await client.post(
                "https://google.serper.dev/search",
                headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
                json={"q": query, "gl": "fi", "hl": "fi", "num": 5},
                timeout=12.0,
            )
            if r.status_code == 200:
                data = r.json()
                wolt_url = match_wolt_result(name, data.get("organic") or [])
                return vid, {"checked": True, "onWolt": bool(wolt_url), "woltUrl": wolt_url}
        except Exception:
            pass
    return vid, {"checked": False, "onWolt": False, "woltUrl": None}


async def main() -> None:
    load_env()
    api_key = os.environ.get("SERPER_API_KEY", "").strip()
    if not api_key:
        raise SystemExit("SERPER_API_KEY missing in pipeline/.env")

    venues = json.loads(VENUES_PATH.read_text(encoding="utf-8"))
    cache: dict[str, dict] = {}
    if CACHE_PATH.exists():
        cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))

    todo = [v for v in venues if v["id"] not in cache or not cache[v["id"]].get("checked")]
    print(f"Total venues: {len(venues)} | Already cached: {len(venues) - len(todo)} | To query via Serper: {len(todo)}", flush=True)

    if todo:
        sem = asyncio.Semaphore(15)
        async with httpx.AsyncClient() as client:
            batch_size = 100
            for i in range(0, len(todo), batch_size):
                batch = todo[i : i + batch_size]
                results = await asyncio.gather(
                    *(check_one(client, sem, api_key, v) for v in batch)
                )
                for vid, res in results:
                    cache[vid] = res
                CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
                CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
                done = min(i + batch_size, len(todo))
                on_wolt_so_far = sum(1 for c in cache.values() if c.get("onWolt"))
                print(f"[serper] {done}/{len(todo)} checked | onWolt={on_wolt_so_far}", flush=True)

    counts = {"not_on_wolt": 0, "wolt_and_own_site": 0, "wolt_only": 0}
    for v in venues:
        c = cache.get(v["id"])
        if c and c.get("checked"):
            v["woltCheckMethod"] = "search_api"
            if c.get("onWolt"):
                if v.get("woltStatus") == "wolt_and_own_site":
                    pass
                else:
                    v["woltStatus"] = "wolt_only"
            else:
                v["woltStatus"] = "not_on_wolt"
        counts[v.get("woltStatus", "not_on_wolt")] = counts.get(v.get("woltStatus", "not_on_wolt"), 0) + 1

    VENUES_PATH.write_text(json.dumps(venues, ensure_ascii=False), encoding="utf-8")
    print(f"DONE! Verified Wolt stats across {len(venues)} venues: {counts}", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
