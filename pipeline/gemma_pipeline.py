"""Resumable local Gemma 4 (Ollama) pipeline for Gou Helsinki venues.

Rules enforced:
1. Never feeds raw HTML to Gemma — uses clean Markdown via Crawl4AI (when enabled & available)
   truncated to MAX_MARKDOWN_CHARS, respecting robots.txt.
2. Saves each venue immediately to `data/venues/<id>.json` so interrupted runs resume cleanly.
3. Disables thinking mode (`think=False`) for fast bulk structured JSON conversion.
4. Enforces the locked Pydantic JSON schema via Ollama's `format` parameter.

Usage:
    python3 pipeline/gemma_pipeline.py --limit 10 --model gemma4:26b
    python3 pipeline/gemma_pipeline.py --limit 5 --crawl
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
import random
from pathlib import Path
from typing import Optional

import httpx
import ollama
from dotenv import load_dotenv

from schemas import GeneratedVenuePayload, OpeningHourEntry, Venue

load_dotenv()

ROOT = Path(__file__).resolve().parent.parent
RAW_PATH = ROOT / "data" / "osm_helsinki_raw.json"
VENUES_DIR = ROOT / "data" / "venues"
MAX_MARKDOWN_CHARS = 10_000

# Curated high-resolution Unsplash food/venue photos used as fallback when no API key is configured
FALLBACK_IMAGES: dict[str, list[str]] = {
    "pizza": [
        "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=900&q=80",
    ],
    "burger": [
        "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=900&q=80",
    ],
    "sushi": [
        "https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1553621042-f6e147245754?auto=format&fit=crop&w=900&q=80",
    ],
    "cafe": [
        "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80",
    ],
    "bakery": [
        "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=900&q=80",
    ],
    "grocery": [
        "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1506617420156-8e4536971650?auto=format&fit=crop&w=900&q=80",
    ],
    "pharmacy": [
        "https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=900&q=80",
    ],
    "salad": [
        "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80",
    ],
    "pasta": [
        "https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=900&q=80",
    ],
    "drink": [
        "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=900&q=80",
    ],
    "default": [
        "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=80",
    ],
}


def pick_fallback_image(query: str, venue_type: str = "restaurant") -> str:
    q = (query or "").lower()
    for key in ("pizza", "burger", "sushi", "pasta", "salad", "drink", "coffee", "cake", "bread"):
        if key in q:
            bucket = "cafe" if key in ("coffee", "cake") else ("bakery" if key == "bread" else key)
            imgs = FALLBACK_IMAGES.get(bucket, FALLBACK_IMAGES["default"])
            idx = int(hashlib.md5(q.encode()).hexdigest(), 16) % len(imgs)
            return imgs[idx]
    imgs = FALLBACK_IMAGES.get(venue_type, FALLBACK_IMAGES["default"])
    idx = int(hashlib.md5((q or venue_type).encode()).hexdigest(), 16) % len(imgs)
    return imgs[idx]


def resolve_image_url(query: str, venue_type: str = "restaurant") -> str:
    """Resolve an image URL using Unsplash or Pexels API if configured, else deterministic fallback."""
    unsplash_key = os.getenv("UNSPLASH_ACCESS_KEY")
    if unsplash_key:
        try:
            r = httpx.get(
                "https://api.unsplash.com/search/photos",
                params={"query": query, "per_page": 1, "orientation": "landscape"},
                headers={"Authorization": f"Client-ID {unsplash_key}"},
                timeout=8.0,
            )
            if r.status_code == 200:
                results = r.json().get("results", [])
                if results:
                    return results[0]["urls"]["regular"]
        except Exception:
            pass

    pexels_key = os.getenv("PEXELS_API_KEY")
    if pexels_key:
        try:
            r = httpx.get(
                "https://api.pexels.com/v1/search",
                params={"query": query, "per_page": 1, "orientation": "landscape"},
                headers={"Authorization": pexels_key},
                timeout=8.0,
            )
            if r.status_code == 200:
                photos = r.json().get("photos", [])
                if photos:
                    return photos[0]["src"]["large"]
        except Exception:
            pass

    return pick_fallback_image(query, venue_type)


async def crawl_website_markdown(url: str) -> tuple[Optional[str], Optional[str]]:
    """Use Crawl4AI to extract clean Markdown and logo/og:image from a public website.

    Returns (markdown_text, logo_url). Gracefully returns (None, None) if crawl4ai
    is not installed or the site cannot be fetched.
    """
    try:
        from crawl4ai import AsyncWebCrawler, CrawlerRunConfig  # type: ignore
    except ImportError:
        return None, None

    try:
        config = CrawlerRunConfig(check_robots_txt=True, page_timeout=15000)
        async with AsyncWebCrawler() as crawler:
            result = await crawler.arun(url=url, config=config)
            if not result or not result.success:
                return None, None
            md = (result.markdown or "").strip()
            if len(md) > MAX_MARKDOWN_CHARS:
                md = md[:MAX_MARKDOWN_CHARS]
            meta = getattr(result, "metadata", None) or {}
            logo_url = meta.get("og:image") or meta.get("twitter:image")
            return (md if len(md) > 150 else None), logo_url
    except Exception as exc:
        print(f"  [crawl] Skipping {url}: {exc}")
        return None, None


def default_opening_hours() -> list[OpeningHourEntry]:
    return [
        OpeningHourEntry(day="mon", open="10:30", close="21:30"),
        OpeningHourEntry(day="tue", open="10:30", close="21:30"),
        OpeningHourEntry(day="wed", open="10:30", close="21:30"),
        OpeningHourEntry(day="thu", open="10:30", close="22:00"),
        OpeningHourEntry(day="fri", open="10:30", close="23:00"),
        OpeningHourEntry(day="sat", open="11:00", close="23:00"),
        OpeningHourEntry(day="sun", open="12:00", close="21:00"),
    ]


def generate_venue_with_groq(prompt: str, api_key: str) -> Optional[GeneratedVenuePayload]:
    """Fast 1-2s generation via free Groq API, returning None on rate limit/error for Gemma fallback."""
    schema_hint = json.dumps(GeneratedVenuePayload.model_json_schema(), ensure_ascii=False)
    try:
        r = httpx.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
                "temperature": 0.4,
                "response_format": {"type": "json_object"},
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "Palauta VAIN validi JSON-objekti, joka noudattaa täsmälleen tätä JSON-skeemaa:\n"
                            f"{schema_hint}"
                        ),
                    },
                    {"role": "user", "content": prompt},
                ],
            },
            timeout=25.0,
        )
        if r.status_code == 200:
            content = r.json()["choices"][0]["message"]["content"]
            return GeneratedVenuePayload.model_validate_json(content)
        print(f"  [groq] HTTP {r.status_code}, falling back to local Gemma 4...")
    except Exception as exc:
        print(f"  [groq] Fallback to local Gemma 4 ({exc})")
    return None


def generate_venue_with_gemma(
    raw: dict,
    model: str,
    markdown_text: Optional[str] = None,
    items_target: int = 10,
) -> GeneratedVenuePayload:
    """Call Groq API (if GROQ_API_KEY is set) with automatic fallback to local Ollama Gemma 4."""
    vat_hint = "10.0 (lääkkeet) tai 25.5 (muut)" if raw["venueType"] == "pharmacy" else "14.0 (ruoka/juoma)"

    if markdown_text:
        source_block = (
            f"Alla on toimipaikan verkkosivulta siivottu Markdown-teksti. "
            f"Poimi siitä todelliset tuotteet, hinnat ja kategoriat:\n\n{markdown_text}"
        )
    else:
        source_block = (
            f"Toimipaikalle ei löytynyt verkkosivun ruokalistaa. Luo realistinen, "
            f"suomalaiselle asiakkaalle uskottava valikoima (3 kategoriaa, yhteensä ~{items_target} tuotetta), "
            f"jossa on aidot eurohinnat sentteinä (esim. 1490 = 14,90 €) ja 1–2 tuotteelle "
            f"realistiset lisävalintaryhmät (esim. annoskoko tai 'Valitse täytteet')."
        )

    prompt = (
        f"Olet suomalaisen ruoka- ja kauppakuljetusalustan (kuten Wolt) data-arkkitehti.\n"
        f"Toimipaikka: {raw['name']}\n"
        f"Tyyppi: {raw['venueType']}\n"
        f"Keittiö/tagit (OSM): {raw.get('cuisineRaw') or 'ei määritelty'}\n"
        f"Osoite: {raw['address']}, {raw['postalCode']} {raw['city']}\n"
        f"ALV-kanta: {vat_hint}\n\n"
        f"{source_block}\n\n"
        f"Vaaditut säännöt:\n"
        f"- Palauta täsmälleen annetun JSON-skeeman mukainen rakenne.\n"
        f"- Jokaiselle tuotteelle suomen- ja englanninkielinen nimi ja lyhyt kuvaus.\n"
        f"- Jokaiselle tuotteelle tarkka englanninkielinen `imageSearchQuery` (esim. 'neapolitan pepperoni pizza').\n"
        f"- Merkitse 2–3 suosituinta tuotetta `isPopular: true`.\n"
    )

    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    if groq_key:
        groq_result = generate_venue_with_groq(prompt, groq_key)
        if groq_result is not None:
            return groq_result

    response = ollama.chat(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        format=GeneratedVenuePayload.model_json_schema(),
        think=False,
        options={"temperature": 0.4},
    )
    content = response["message"]["content"]
    return GeneratedVenuePayload.model_validate_json(content)


def process_venue(raw: dict, model: str, enable_crawl: bool, items_target: int) -> Venue:
    markdown_text: Optional[str] = None
    logo_url: Optional[str] = None

    if enable_crawl and raw.get("website"):
        markdown_text, logo_url = asyncio.run(crawl_website_markdown(raw["website"]))

    payload = generate_venue_with_gemma(
        raw=raw,
        model=model,
        markdown_text=markdown_text,
        items_target=items_target,
    )

    # Resolve images for cover and each menu item
    cover_url = resolve_image_url(payload.coverImageSearchQuery, raw["venueType"])
    for cat in payload.categories:
        for item in cat.items:
            if not item.imageUrl:
                item.imageUrl = resolve_image_url(item.imageSearchQuery, raw["venueType"])

    rng = random.Random(raw["id"])
    return Venue(
        id=raw["id"],
        slug=raw["slug"],
        osmId=raw.get("osmId"),
        name=raw["name"],
        venueType=raw["venueType"],
        descriptionFi=payload.descriptionFi,
        descriptionEn=payload.descriptionEn,
        cuisines=payload.cuisines,
        address=raw["address"],
        postalCode=raw["postalCode"],
        city=raw["city"],
        coordinates=raw["coordinates"],
        website=raw.get("website"),
        logoUrl=logo_url,
        coverImageUrl=cover_url,
        coverImageSearchQuery=payload.coverImageSearchQuery,
        rating=round(rng.uniform(4.2, 4.9), 1),
        reviewCount=rng.randint(45, 650),
        deliveryFeeCents=rng.choice([0, 190, 290, 390]),
        minOrderCents=1000,
        estimatedDeliveryMin=rng.choice([15, 20, 25]),
        estimatedDeliveryMax=rng.choice([30, 35, 45]),
        priceRange=payload.priceRange,
        openingHoursRaw=raw.get("openingHoursRaw"),
        openingHours=default_opening_hours(),
        isOpen=True,
        categories=payload.categories,
        dataSource="osm+crawl" if markdown_text else "osm+generated",
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Run local Gemma 4 venue pipeline")
    parser.add_argument("--limit", type=int, default=6, help="Max venues to process in this run")
    parser.add_argument("--model", type=str, default="gemma4:26b", help="Local Ollama model name")
    parser.add_argument("--crawl", action="store_true", help="Enable Crawl4AI website crawling")
    parser.add_argument("--items", type=int, default=8, help="Target menu items per generated venue")
    args = parser.parse_args()

    if not RAW_PATH.exists():
        raise SystemExit(f"Missing {RAW_PATH}. Run `python3 pipeline/overpass_fetch.py` first.")

    VENUES_DIR.mkdir(parents=True, exist_ok=True)
    raw_venues: list[dict] = json.loads(RAW_PATH.read_text(encoding="utf-8"))

    processed = 0
    for idx, raw in enumerate(raw_venues, start=1):
        out_file = VENUES_DIR / f"{raw['id']}.json"
        if out_file.exists():
            print(f"[{idx}] Skipping {raw['name']} (already exists at {out_file.name})")
            continue

        print(f"[{idx}] Processing {raw['name']} ({raw['venueType']}) with {args.model}...")
        try:
            venue = process_venue(raw, model=args.model, enable_crawl=args.crawl, items_target=args.items)
            out_file.write_text(venue.model_dump_json(indent=2), encoding="utf-8")
            print(f"  -> Saved {out_file.name} ({sum(len(c.items) for c in venue.categories)} items)")
            processed += 1
            if processed % 25 == 0:
                all_v = [json.loads(f.read_text(encoding="utf-8")) for f in sorted(VENUES_DIR.glob("*.json"))]
                snap = ROOT / "web" / "src" / "data" / "venues.json"
                snap.write_text(json.dumps(all_v, ensure_ascii=False, indent=2), encoding="utf-8")
                print(f"  [snapshot] Updated web/src/data/venues.json ({len(all_v)} venues total)")
        except Exception as exc:
            print(f"  [ERROR] Failed {raw['name']}: {exc}")

        if processed >= args.limit:
            break

    print(f"Done. Processed {processed} new venue(s).")


if __name__ == "__main__":
    main()
