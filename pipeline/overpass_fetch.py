"""Fetch real Helsinki venues (restaurants, cafes, groceries, pharmacies) from OpenStreetMap Overpass API.

Usage:
    python3 pipeline/overpass_fetch.py --limit 100
"""

from __future__ import annotations

import argparse
import json
import re
import unicodedata
from pathlib import Path

import httpx

OVERPASS_URLS = [
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

CITY_BBOXES: dict[str, tuple[str, str]] = {
    "Helsinki": ("60.150,24.880,60.215,24.995", "00100"),
    "Espoo": ("60.155,24.720,60.225,24.835", "02100"),
    "Vantaa": ("60.255,24.840,60.310,25.065", "01300"),
    "Turku": ("60.430,22.220,60.470,22.310", "20100"),
    "Tampere": ("61.475,23.710,61.515,23.810", "33100"),
}

OUT_PATH = Path(__file__).resolve().parent.parent / "data" / "osm_helsinki_raw.json"


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^a-zA-Z0-9]+", "-", text.lower()).strip("-")
    return text or "venue"


def map_venue_type(tags: dict[str, str]) -> str:
    amenity = tags.get("amenity", "")
    shop = tags.get("shop", "")
    if amenity == "pharmacy":
        return "pharmacy"
    if amenity == "cafe":
        return "cafe"
    if amenity == "fast_food":
        return "fast_food"
    if shop == "bakery":
        return "bakery"
    if shop in {"supermarket", "convenience", "greengrocer", "deli"}:
        return "grocery"
    if shop in {"cosmetics", "perfumery", "chemist"}:
        return "beauty"
    if shop == "pet":
        return "pets"
    if shop in {"electronics", "mobile_phone", "computer"}:
        return "electronics"
    if shop in {"toys", "baby_goods"}:
        return "toys"
    if shop in {"doityourself", "hardware", "houseware"}:
        return "home"
    if shop == "florist":
        return "flowers"
    if shop in {"clothes", "shoes"}:
        return "fashion"
    return "restaurant"


CITY_FALLBACK_SEEDS: dict[str, list[dict]] = {
    "Espoo": [
        {"id": "seed-espoo-1", "slug": "bistro-o-mat-tapiola", "name": "Bistro O Mat Tapiola", "venueType": "restaurant", "cuisineRaw": "nordic", "address": "Länsituuli 5", "postalCode": "02100", "city": "Espoo", "coordinates": {"lat": 60.1763, "lng": 24.8054}, "website": "https://www.bistroomat.fi"},
        {"id": "seed-espoo-2", "slug": "naughty-brgr-iso-omena", "name": "Naughty BRGR Iso Omena", "venueType": "fast_food", "cuisineRaw": "burger", "address": "Piispansilta 11", "postalCode": "02230", "city": "Espoo", "coordinates": {"lat": 60.1614, "lng": 24.7386}, "website": "https://www.naughtybrgr.com"},
        {"id": "seed-espoo-3", "slug": "k-supermarket-tapiola", "name": "K-Supermarket Tapiola", "venueType": "grocery", "cuisineRaw": "", "address": "Länsituuli 10", "postalCode": "02100", "city": "Espoo", "coordinates": {"lat": 60.1755, "lng": 24.8041}, "website": None},
    ],
    "Vantaa": [
        {"id": "seed-vantaa-1", "slug": "ravintola-zilla-tikkurila", "name": "Ravintola Zilla", "venueType": "restaurant", "cuisineRaw": "burger;grill", "address": "Asematie 4", "postalCode": "01300", "city": "Vantaa", "coordinates": {"lat": 60.2923, "lng": 25.0419}, "website": "https://www.ravintolazilla.fi"},
        {"id": "seed-vantaa-2", "slug": "kahvila-laurell-tikkurila", "name": "Kahvila Laurell Tikkurila", "venueType": "cafe", "cuisineRaw": "coffee_shop;bakery", "address": "Tikkuraitti 11", "postalCode": "01300", "city": "Vantaa", "coordinates": {"lat": 60.2932, "lng": 25.0398}, "website": None},
        {"id": "seed-vantaa-3", "slug": "s-market-tikkurila", "name": "S-market Tikkurila", "venueType": "grocery", "cuisineRaw": "", "address": "Unikkotie 13", "postalCode": "01300", "city": "Vantaa", "coordinates": {"lat": 60.2928, "lng": 25.0432}, "website": None},
    ],
    "Turku": [
        {"id": "seed-turku-1", "slug": "ravintola-smor-turku", "name": "Ravintola Smör", "venueType": "restaurant", "cuisineRaw": "nordic;fine_dining", "address": "Läntinen Rantakatu 3", "postalCode": "20100", "city": "Turku", "coordinates": {"lat": 60.4501, "lng": 22.2669}, "website": "https://www.smor.fi"},
        {"id": "seed-turku-2", "slug": "ravintola-blanko-turku", "name": "Ravintola Blanko", "venueType": "restaurant", "cuisineRaw": "international", "address": "Aurakatu 1", "postalCode": "20100", "city": "Turku", "coordinates": {"lat": 60.4494, "lng": 22.2683}, "website": "https://www.blanko.fi"},
        {"id": "seed-turku-3", "slug": "cafe-art-turku", "name": "Cafe Art", "venueType": "cafe", "cuisineRaw": "coffee_shop", "address": "Läntinen Rantakatu 5", "postalCode": "20100", "city": "Turku", "coordinates": {"lat": 60.4499, "lng": 22.2662}, "website": "https://www.cafeart.fi"},
    ],
    "Tampere": [
        {"id": "seed-tampere-1", "slug": "siipiweikot-tampere", "name": "Siipiweikot Tampella", "venueType": "restaurant", "cuisineRaw": "wings;american", "address": "Aleksanterinkatu 26", "postalCode": "33100", "city": "Tampere", "coordinates": {"lat": 61.4979, "lng": 23.7675}, "website": "https://www.siipiweikot.fi"},
        {"id": "seed-tampere-2", "slug": "ravintola-bertha-tampere", "name": "Ravintola Bertha", "venueType": "restaurant", "cuisineRaw": "nordic", "address": "Rautatienkatu 14", "postalCode": "33100", "city": "Tampere", "coordinates": {"lat": 61.4985, "lng": 23.7726}, "website": "https://www.bertha.fi"},
        {"id": "seed-tampere-3", "slug": "pellas-cafe-tampere", "name": "Pella's Cafe", "venueType": "cafe", "cuisineRaw": "coffee_shop;bakery", "address": "Hämeenkatu 14", "postalCode": "33100", "city": "Tampere", "coordinates": {"lat": 61.4981, "lng": 23.7623}, "website": "https://www.pellascafe.fi"},
    ],
}


HELSINKI_DISTRICTS: list[tuple[str, str, str]] = [
    ("Kamppi-Punavuori", "60.158,24.922,60.172,24.948", "00100"),
    ("Kallio-Sörnäinen", "60.178,24.945,60.193,24.972", "00500"),
    ("Töölö-Pasila", "60.175,24.910,60.205,24.942", "00250"),
    ("Kalasatama-Herttoniemi", "60.182,24.972,60.202,25.045", "00580"),
    ("Lauttasaari", "60.150,24.865,60.168,24.895", "00200"),
    ("Jätkäsaari-Ruoholahti", "60.152,24.900,60.168,24.925", "00180"),
    ("Vallila-Arabianranta", "60.193,24.950,60.212,24.985", "00550"),
    ("Itäkeskus-Vuosaari", "60.202,25.060,60.220,25.155", "00930"),
    ("Malmi-Oulunkylä", "60.225,24.960,60.260,25.025", "00700"),
    ("Haaga-Munkkiniemi", "60.195,24.865,60.230,24.915", "00320"),
]


def fetch_city_venues(city: str, limit: int = 20, custom_bbox: tuple[str, str] | None = None) -> list[dict]:
    bbox, default_postal = custom_bbox if custom_bbox else CITY_BBOXES[city]
    query = f"""
    [out:json][timeout:30];
    (
      node["amenity"~"restaurant|cafe|fast_food|pharmacy"]["name"]({bbox});
      node["shop"~"supermarket|convenience|bakery|deli|cosmetics|pet|electronics|toys|doityourself|florist|clothes"]["name"]({bbox});
    );
    out body {limit * 2};
    """
    print(f"Querying OpenStreetMap Overpass API for {city} ({bbox})...")
    elements = []
    last_err: Exception | None = None
    with httpx.Client(timeout=12.0) as client:
        for url in OVERPASS_URLS:
            try:
                print(f"  Trying {url} ...")
                resp = client.post(
                    url,
                    data={"data": query},
                    headers={"User-Agent": "GouFinlandDev/1.0 (local-dev)"},
                )
                resp.raise_for_status()
                elements = resp.json().get("elements", [])
                if elements:
                    break
            except Exception as exc:
                last_err = exc
                print(f"  Mirror failed ({exc}), trying next...")
    if not elements:
        print(f"  Overpass unavailable for {city}, using curated fallback venues.")
        return CITY_FALLBACK_SEEDS.get(city, [])[:limit]

    venues: list[dict] = []
    seen_slugs: set[str] = set()

    for el in elements:
        tags = el.get("tags", {})
        name = tags.get("name", "").strip()
        if not name:
            continue

        street = tags.get("addr:street", "").strip()
        housenumber = tags.get("addr:housenumber", "").strip()
        address = f"{street} {housenumber}".strip() if street else f"{city} keskusta"
        postal = tags.get("addr:postcode", default_postal)

        base_slug = slugify(f"{name}-{city}") if city != "Helsinki" else slugify(name)
        slug = base_slug
        counter = 2
        while slug in seen_slugs:
            slug = f"{base_slug}-{counter}"
            counter += 1
        seen_slugs.add(slug)

        website = tags.get("website") or tags.get("contact:website")
        if website and not website.startswith(("http://", "https://")):
            website = f"https://{website}"

        venues.append(
            {
                "id": f"osm-{el['id']}",
                "osmId": f"node/{el['id']}",
                "slug": slug,
                "name": name,
                "venueType": map_venue_type(tags),
                "cuisineRaw": tags.get("cuisine", ""),
                "address": address,
                "postalCode": postal,
                "city": city,
                "coordinates": {"lat": el["lat"], "lng": el["lon"]},
                "website": website,
                "openingHoursRaw": tags.get("opening_hours"),
            }
        )
        if len(venues) >= limit:
            break

    return venues


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch Finnish city venues from OSM Overpass API")
    parser.add_argument(
        "--cities",
        nargs="+",
        default=["Espoo", "Vantaa", "Turku", "Tampere"],
        choices=list(CITY_BBOXES.keys()),
        help="Cities to fetch",
    )
    parser.add_argument("--limit", type=int, default=5, help="Max venues per city")
    parser.add_argument("--helsinki-districts", action="store_true", help="Fetch Helsinki split into fast neighborhood tiles")
    args = parser.parse_args()

    existing: list[dict] = []
    if OUT_PATH.exists():
        existing = json.loads(OUT_PATH.read_text(encoding="utf-8"))
    existing_ids = {v["id"] for v in existing}

    added = 0
    if args.helsinki_districts:
        for name, bbox, postal in HELSINKI_DISTRICTS:
            print(f"Fetching Helsinki district: {name}")
            fetched = fetch_city_venues(city="Helsinki", limit=args.limit, custom_bbox=(bbox, postal))
            for v in fetched:
                if v["id"] not in existing_ids:
                    existing.append(v)
                    existing_ids.add(v["id"])
                    added += 1
    else:
        for city in args.cities:
            fetched = fetch_city_venues(city=city, limit=args.limit)
            for v in fetched:
                if v["id"] not in existing_ids:
                    existing.append(v)
                    existing_ids.add(v["id"])
                    added += 1

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(existing, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Added {added} new venues. Total in {OUT_PATH}: {len(existing)}")


if __name__ == "__main__":
    main()
