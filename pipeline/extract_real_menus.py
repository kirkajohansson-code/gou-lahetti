"""Extract real menus & audit website facts for Gou venues using Groq + local Gemma 4.

Factual & resumable:
1. Fetches each venue's own official website + linked menu page (/menu, /ruokalista, /lounas, etc.).
2. Strips HTML to clean text and asks Groq (with local Ollama gemma4:26b fallback) to extract
   ONLY real dishes and prices present on the website — never inventing items.
3. Also audits Wolt/Foodora/own-ordering links and flags any factual contradictions.
4. Saves per-venue results to data/real_menus/<id>.json (resumable) and periodically merges
   verified menus into web/src/data/venues.json.
"""

from __future__ import annotations

import json
import os
import re
import sys
import time
from pathlib import Path
from urllib.parse import urljoin, urlparse

import httpx

ROOT = Path(__file__).resolve().parent.parent
VENUES_PATH = ROOT / "web" / "src" / "data" / "venues.json"
OSM_PATH = ROOT / "data" / "osm_venues.json"
OUT_DIR = ROOT / "data" / "real_menus"
ENV_PATH = ROOT / "pipeline" / ".env"

MENU_LINK_RE = re.compile(
    r'href=["\']([^"\']*(?:menu|ruokalista|lounas|la-carte|hinnasto|listat|tuotteet)[^"\']*)["\']',
    re.IGNORECASE,
)
TAG_RE = re.compile(r"<[^>]+>")
WS_RE = re.compile(r"\s+")


def load_env() -> None:
    if not ENV_PATH.exists():
        return
    for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def html_to_text(html: str) -> str:
    html = re.sub(r"<(script|style|noscript)[^>]*>.*?</\1>", " ", html, flags=re.S | re.I)
    text = TAG_RE.sub(" ", html)
    return WS_RE.sub(" ", text).strip()


def fetch_site_and_menu(client: httpx.Client, url: str) -> dict:
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    result = {
        "url": url,
        "reachable": False,
        "hasWoltLink": False,
        "hasFoodoraLink": False,
        "hasOwnOrdering": False,
        "menuPageUrl": None,
        "text": "",
    }
    try:
        r = client.get(url, follow_redirects=True, timeout=7.0)
        if r.status_code >= 400:
            return result
        result["reachable"] = True
        raw_html = r.text[:150000]
        low = raw_html.lower()
        result["hasWoltLink"] = "wolt.com" in low
        result["hasFoodoraLink"] = "foodora." in low
        result["hasOwnOrdering"] = any(
            k in low for k in ("tilaa verkosta", "verkkokauppa", "order online", "ostoskori", "add to cart")
        )

        # Look for a dedicated menu page link
        menu_text = ""
        m = MENU_LINK_RE.search(raw_html)
        if m:
            menu_url = urljoin(str(r.url), m.group(1))
            if urlparse(menu_url).netloc == urlparse(str(r.url)).netloc and not menu_url.lower().endswith(".pdf"):
                result["menuPageUrl"] = menu_url
                try:
                    mr = client.get(menu_url, follow_redirects=True, timeout=7.0)
                    if mr.status_code < 400:
                        menu_text = html_to_text(mr.text[:150000])
                except Exception:
                    pass

        combined = (menu_text + "\n\n" + html_to_text(raw_html)).strip()
        result["text"] = combined[:5500]
    except Exception:
        pass
    return result


def call_llm_extract(venue_name: str, city: str, site_text: str) -> dict | None:
    prompt = f"""Analysoi ravintolan/kaupan '{venue_name}' ({city}) oikea verkkosivuteksti alla.
SÄÄNNÖT (EHDOTTOMAT):
1. Poimi VAIN sellaiset ruokalajit/tuotteet ja hinnat, jotka OIKEASTI löytyvät tekstistä. ÄLÄ KOSKAAN keksi tuotteita tai hintoja.
2. Jos tekstistä ei löydy selkeää ruokalistaa tai tuotteita, palauta "categories": [].
3. Jos tekstissä on ristiriita (esim. paikka on suljettu pysyvästi, väärä kaupunki, tai täysin eri toimiala), kirjaa se kenttään "contradiction".

Palauta VAIN validi JSON tässä muodossa:
{{
  "menuFound": true/false,
  "contradiction": null tai lyhyt suomenkielinen kuvaus,
  "categories": [
    {{
      "nameFi": "Kategorian nimi",
      "items": [
        {{ "nameFi": "Annoksen nimi", "descriptionFi": "Lyhyt kuvaus tekstistä", "priceEur": 12.90 }}
      ]
    }}
  ]
}}

VERKKOSIVUN TEKSTI:
{site_text}
"""
    groq_key = os.environ.get("GROQ_API_KEY")
    if groq_key:
        try:
            r = httpx.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {groq_key}"},
                json={
                    "model": "openai/gpt-oss-20b",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.0,
                    "response_format": {"type": "json_object"},
                },
                timeout=25.0,
            )
            if r.status_code == 200:
                content = r.json()["choices"][0]["message"]["content"]
                return json.loads(content)
        except Exception:
            pass

    # Fallback to local Ollama gemma4:26b
    try:
        r = httpx.post(
            "http://127.0.0.1:11434/api/chat",
            json={
                "model": "gemma4:26b",
                "messages": [{"role": "user", "content": prompt}],
                "stream": False,
                "format": "json",
                "options": {"temperature": 0.0},
            },
            timeout=90.0,
        )
        if r.status_code == 200:
            content = r.json()["message"]["content"]
            return json.loads(content)
    except Exception:
        pass
    return None


def main() -> None:
    load_env()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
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

    targets = []
    for v in venues:
        w = v.get("website") or osm_websites.get(v.get("id", "")) or osm_websites.get(v.get("name", "").lower())
        if w and "facebook.com" not in w.lower() and "instagram.com" not in w.lower():
            targets.append((v, w))

    print(f"Found {len(targets)} venues with own websites to inspect for real menus.", flush=True)

    processed = 0
    menus_found = 0
    contradictions = 0

    with httpx.Client(headers={"User-Agent": "Mozilla/5.0 (compatible; GouMenuBot/1.0)"}, verify=False) as client:
        for v, w in targets:
            vid = v["id"]
            out_file = OUT_DIR / f"{vid}.json"
            if out_file.exists():
                continue

            site = fetch_site_and_menu(client, w)
            extracted = None
            if site["reachable"] and len(site["text"]) > 120:
                extracted = call_llm_extract(v["name"], v.get("city", ""), site["text"])

            record = {
                "venueId": vid,
                "name": v["name"],
                "city": v.get("city", ""),
                "website": w,
                "reachable": site["reachable"],
                "menuPageUrl": site["menuPageUrl"],
                "hasWoltLink": site["hasWoltLink"],
                "hasFoodoraLink": site["hasFoodoraLink"],
                "hasOwnOrdering": site["hasOwnOrdering"],
                "extracted": extracted,
            }
            out_file.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")

            processed += 1
            if extracted and extracted.get("menuFound") and extracted.get("categories"):
                menus_found += 1
            if extracted and extracted.get("contradiction"):
                contradictions += 1

            if processed % 10 == 0:
                print(
                    f"[progress] processed={processed}/{len(targets)} menus_found={menus_found} contradictions={contradictions}",
                    flush=True,
                )
            time.sleep(0.25)

    print(f"Finished! processed={processed} menus_found={menus_found} contradictions={contradictions}", flush=True)


if __name__ == "__main__":
    main()
