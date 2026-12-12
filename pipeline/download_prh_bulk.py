"""Download the entire Finnish PRH YTJ Business Register in a single bulk ZIP
and index all active companies into a fast local SQLite database (data/prh_companies.sqlite).

Endpoint: https://avoindata.prh.fi/opendata-ytj-api/v3/all_companies
- Free, official PRH Open Data, updated daily.
- Eliminates all API rate limits: enables <1ms local Y-tunnus & company autofill
  for /partner, /couriers, /admin, and bulk matching of all Ovikko venues.
"""

from __future__ import annotations

import json
import sqlite3
import zipfile
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
ZIP_PATH = ROOT / "data" / "prh_all_companies.zip"
DB_PATH = ROOT / "data" / "prh_companies.sqlite"
BULK_URL = "https://avoindata.prh.fi/opendata-ytj-api/v3/all_companies"


def download_zip() -> None:
    ZIP_PATH.parent.mkdir(parents=True, exist_ok=True)
    print(f"Downloading PRH bulk register from {BULK_URL} ...", flush=True)
    with httpx.stream(
        "GET",
        BULK_URL,
        headers={"User-Agent": "OvikkoPRHBulk/1.0"},
        follow_redirects=True,
        timeout=120.0,
    ) as r:
        r.raise_for_status()
        total = 0
        with ZIP_PATH.open("wb") as f:
            for chunk in r.iter_bytes(chunk_size=1024 * 256):
                f.write(chunk)
                total += len(chunk)
    print(f"Downloaded {total / (1024 * 1024):.1f} MB -> {ZIP_PATH}", flush=True)


def build_sqlite() -> None:
    if DB_PATH.exists():
        DB_PATH.unlink()
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute(
        """
        CREATE TABLE companies (
            business_id TEXT PRIMARY KEY,
            legal_name TEXT NOT NULL,
            legal_name_lower TEXT NOT NULL,
            street TEXT,
            postal_code TEXT,
            city TEXT,
            website TEXT
        )
        """
    )

    inserted = 0
    with zipfile.ZipFile(ZIP_PATH, "r") as zf:
        json_names = [n for n in zf.namelist() if n.endswith(".json")]
        for jname in json_names:
            print(f"Parsing {jname} ...", flush=True)
            with zf.open(jname) as fh:
                companies = json.load(fh)
            rows = []
            for c in companies:
                bid = (c.get("businessId") or {}).get("value") or ""
                names = c.get("names") or []
                legal = names[0].get("name") if names else ""
                if not bid or not legal:
                    continue
                addrs = c.get("addresses") or []
                addr = addrs[0] if addrs else {}
                post_offices = addr.get("postOffices") or []
                street = " ".join(
                    p for p in (addr.get("street"), addr.get("buildingNumber")) if p
                ).strip()
                city = (post_offices[0].get("city") or "").title() if post_offices else ""
                website = (c.get("website") or {}).get("url") or ""
                rows.append((bid, legal, legal.lower(), street, str(addr.get("postCode") or ""), city, website))
            cur.executemany(
                "INSERT OR REPLACE INTO companies VALUES (?, ?, ?, ?, ?, ?, ?)",
                rows,
            )
            inserted += len(rows)
            conn.commit()

    cur.execute("CREATE INDEX idx_name_lower ON companies(legal_name_lower)")
    conn.commit()
    conn.close()
    print(f"DONE! Indexed {inserted} Finnish companies into {DB_PATH}", flush=True)


if __name__ == "__main__":
    if not ZIP_PATH.exists():
        download_zip()
    build_sqlite()
