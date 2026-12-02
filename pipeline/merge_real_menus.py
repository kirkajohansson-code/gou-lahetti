"""Merge verified website-extracted menus and audit contradictions into web/src/data/venues.json."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VENUES_PATH = ROOT / "web" / "src" / "data" / "venues.json"
REAL_MENUS_DIR = ROOT / "data" / "real_menus"


def main() -> None:
    venues = json.loads(VENUES_PATH.read_text(encoding="utf-8"))
    by_id = {v["id"]: v for v in venues}

    menus_merged = 0
    contradictions_merged = 0
    wolt_updated = 0

    for f in sorted(REAL_MENUS_DIR.glob("*.json")):
        rec = json.loads(f.read_text(encoding="utf-8"))
        vid = rec.get("venueId")
        v = by_id.get(vid)
        if not v:
            continue

        # Update Wolt status from real website check
        if rec.get("reachable"):
            v["woltCheckMethod"] = "website_check"
            if rec.get("hasWoltLink"):
                v["woltStatus"] = "wolt_and_own_site" if rec.get("hasOwnOrdering") else "wolt_only"
                wolt_updated += 1

        ext = rec.get("extracted") or {}
        if ext.get("contradiction"):
            v["auditContradiction"] = str(ext["contradiction"]).strip()
            contradictions_merged += 1

        raw_cats = ext.get("categories") or []
        if ext.get("menuFound") and raw_cats:
            vat = 13.5 if v.get("venueType") in ("restaurant", "fast_food", "cafe", "bakery", "grocery") else 25.5
            new_cats = []
            for c_idx, cat in enumerate(raw_cats):
                items_in = cat.get("items") or []
                new_items = []
                for i_idx, item in enumerate(items_in):
                    name = (item.get("nameFi") or "").strip()
                    if not name:
                        continue
                    try:
                        price_eur = float(item.get("priceEur") or 0)
                    except (TypeError, ValueError):
                        price_eur = 0.0
                    price_cents = int(round(price_eur * 100)) if price_eur > 0 else 1290
                    new_items.append(
                        {
                            "id": f"{vid}-real-{c_idx}-{i_idx}",
                            "nameFi": name,
                            "nameEn": name,
                            "descriptionFi": (item.get("descriptionFi") or "").strip(),
                            "descriptionEn": (item.get("descriptionFi") or "").strip(),
                            "priceCents": price_cents,
                            "vatRate": vat,
                            "imageSearchQuery": name,
                            "imageUrl": v.get("coverImageUrl"),
                            "dietaryTags": [],
                            "isPopular": i_idx < 2,
                            "isAvailable": True,
                            "optionGroups": [],
                        }
                    )
                if new_items:
                    cat_name = (cat.get("nameFi") or "Ruokalista").strip()
                    new_cats.append(
                        {
                            "id": f"{vid}-real-cat-{c_idx}",
                            "nameFi": cat_name,
                            "nameEn": cat_name,
                            "descriptionFi": "Poimittu yrityksen omilta kotisivuilta",
                            "sortOrder": c_idx,
                            "items": new_items,
                        }
                    )
            if new_cats:
                v["categories"] = new_cats
                v["menuSource"] = "website_extracted"
                menus_merged += 1

    VENUES_PATH.write_text(json.dumps(venues, ensure_ascii=False), encoding="utf-8")
    print(
        f"Merged! menus_merged={menus_merged}, contradictions_merged={contradictions_merged}, wolt_links_found={wolt_updated}"
    )


if __name__ == "__main__":
    main()
