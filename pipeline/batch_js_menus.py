"""Batch-render own-website venues with Playwright (single reused Chromium browser)
and extract real menus + dish photos using Groq + local Gemma 4 fallback.

Resumable: saves each venue to data/js_menus/<id>.json and merges into
web/src/data/venues.json every 25 venues.
"""

from __future__ import annotations

import json
import os
import time
from pathlib import Path

import httpx
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ENV_PATH = ROOT / "pipeline" / ".env"
VENUES_PATH = ROOT / "web" / "src" / "data" / "venues.json"
OUT_DIR = ROOT / "data" / "js_menus"


def load_env() -> None:
    if not ENV_PATH.exists():
        return
    for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def call_llm(name: str, url: str, imgs: list[dict], text: str) -> dict | None:
    img_lines = "\n".join(
        f"- alt=\"{i['alt'][:40]}\": {i['src']}" for i in imgs[:18]
    )
    prompt = f"""Analysoi ravintolan '{name}' ({url}) renderöity sivu.
Poimi VAIN oikeasti tekstistä löytyvät annokset/tuotteet ja hinnat (älä keksi). Yhdistä sopiva imageUrl kuvalistasta jos löytyy.
Palauta VAIN validi JSON:
{{"menuFound": true/false, "dishes": [{{"nameFi": "...", "descriptionFi": "...", "priceEur": 12.90, "imageUrl": "https://... tai null"}}]}}

KUVAT:
{img_lines}

TEKSTI:
{text[:3500]}
"""
    groq_key = os.environ.get("GROQ_API_KEY")
    if groq_key:
        for model in ("llama-3.1-8b-instant", "openai/gpt-oss-20b"):
            try:
                r = httpx.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {groq_key}"},
                    json={
                        "model": model,
                        "messages": [{"role": "user", "content": prompt}],
                        "temperature": 0.0,
                        "response_format": {"type": "json_object"},
                    },
                    timeout=20.0,
                )
                if r.status_code == 200:
                    return json.loads(r.json()["choices"][0]["message"]["content"])
            except Exception:
                continue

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
            return json.loads(r.json()["message"]["content"])
    except Exception:
        pass
    return None


def main() -> None:
    load_env()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    venues = json.loads(VENUES_PATH.read_text(encoding="utf-8"))

    targets = [
        v
        for v in venues
        if v.get("website")
        and v.get("menuSource") != "website_extracted"
        and "facebook.com" not in (v.get("website") or "").lower()
        and "instagram.com" not in (v.get("website") or "").lower()
        and not (OUT_DIR / f"{v['id']}.json").exists()
    ]
    print(f"Playwright + Groq/Gemma 4 batch targets: {len(targets)} venues", flush=True)

    processed = 0
    found = 0

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1280, "height": 900})
        page = context.new_page()

        for v in targets:
            vid = v["id"]
            url = v["website"].strip()
            if not url.startswith(("http://", "https://")):
                url = "https://" + url
            rec = {"venueId": vid, "name": v["name"], "url": url, "ok": False, "dishes": []}
            try:
                page.goto(url, wait_until="domcontentloaded", timeout=15000)
                page.wait_for_timeout(1200)
                data = page.evaluate(
                    """() => {
                      const imgs = Array.from(document.querySelectorAll('img'))
                        .map(img => ({
                          src: img.currentSrc || img.src || '',
                          alt: (img.alt || '').trim(),
                          w: img.naturalWidth || 0,
                          h: img.naturalHeight || 0
                        }))
                        .filter(i => i.src.startsWith('http') && i.w >= 140 && i.h >= 100);
                      return { imgs: imgs.slice(0, 25), text: (document.body.innerText || '').trim().slice(0, 4000) };
                    }"""
                )
                if len(data["text"]) > 150:
                    parsed = call_llm(v["name"], url, data["imgs"], data["text"])
                    if parsed and parsed.get("menuFound") and parsed.get("dishes"):
                        rec["ok"] = True
                        rec["dishes"] = parsed["dishes"]
                        found += 1
            except Exception:
                pass

            (OUT_DIR / f"{vid}.json").write_text(json.dumps(rec, ensure_ascii=False), encoding="utf-8")
            processed += 1
            if processed % 10 == 0:
                print(f"[js-batch] {processed}/{len(targets)} processed | real_menus_found={found}", flush=True)
            time.sleep(0.2)

        browser.close()

    print(f"DONE! Playwright+Groq/Gemma batch processed={processed} real_menus_found={found}", flush=True)


if __name__ == "__main__":
    main()
