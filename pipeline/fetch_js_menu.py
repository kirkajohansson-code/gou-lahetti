"""Render JavaScript restaurant websites with Playwright (headless Chromium) and extract
real dish photos, logo, cover, and menu items using Groq (openai/gpt-oss-20b) + local Gemma 4 fallback.

Usage:
  pipeline/.venv/bin/python pipeline/fetch_js_menu.py https://www.babashouse.fi
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import httpx
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ENV_PATH = ROOT / "pipeline" / ".env"


def load_env() -> None:
    if not ENV_PATH.exists():
        return
    for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def render_page(url: str) -> dict:
    if not url.startswith(("http://", "https://")):
        url = "https://" + url

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.goto(url, wait_until="networkidle", timeout=25000)
        page.wait_for_timeout(1200)

        menu_link = page.evaluate(
            """() => {
              const links = Array.from(document.querySelectorAll('a[href]'));
              const hit = links.find(a => /menu|ruokalista|lounas|tilaa/i.test((a.textContent || '') + ' ' + a.href));
              return hit ? hit.href : null;
            }"""
        )
        if menu_link and menu_link.startswith("http") and not menu_link.lower().endswith(".pdf"):
            try:
                page.goto(menu_link, wait_until="networkidle", timeout=20000)
                page.wait_for_timeout(1200)
            except Exception:
                pass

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
              const text = (document.body.innerText || '').trim();
              return { finalUrl: location.href, imgs: imgs.slice(0, 45), text: text.slice(0, 6500) };
            }"""
        )
        browser.close()
        return data


def parse_menu_with_llm(url: str, rendered: dict) -> dict:
    load_env()
    img_lines = "\n".join(
        f"- alt=\"{i['alt']}\" ({i['w']}x{i['h']}): {i['src']}"
        for i in rendered["imgs"][:30]
    )
    prompt = f"""Analysoi ravintolan verkkosivulta ({url}) Playwrightilla renderöity ruokalista ja kuvat.
SÄÄNNÖT:
1. Poimi VAIN oikeasti tekstistä löytyvät annokset ja hinnat. Älä keksi tuotteita.
2. Yhdistä jokaiselle annokselle sopivin kuva alla olevasta kuvalistasta (imageUrl), jos selkeä vastaavuus löytyy (esim. alt-tekstin perusteella).
3. Palauta VAIN validi JSON:
{{
  "menuFound": true/false,
  "coverImageUrl": "paras kansikuva URL tai null",
  "logoUrl": "logo URL tai null",
  "dishes": [
    {{ "nameFi": "Annoksen nimi", "descriptionFi": "Kuvaus", "priceEur": 12.90, "imageUrl": "https://... tai null" }}
  ]
}}

KUVAT:
{img_lines}

RENDERÖITY TEKSTI:
{rendered['text']}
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
                timeout=30.0,
            )
            if r.status_code == 200:
                return json.loads(r.json()["choices"][0]["message"]["content"])
        except Exception:
            pass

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

    return {"menuFound": False, "dishes": []}


def extract_menu_from_url(url: str) -> dict:
    rendered = render_page(url)
    parsed = parse_menu_with_llm(url, rendered)
    return {
        "finalUrl": rendered["finalUrl"],
        "renderedImagesCount": len(rendered["imgs"]),
        **parsed,
    }


def main() -> None:
    url = sys.argv[1] if len(sys.argv) > 1 else "https://www.babashouse.fi"
    res = extract_menu_from_url(url)
    print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
