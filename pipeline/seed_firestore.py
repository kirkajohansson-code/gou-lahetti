"""Export `data/venues/*.json` to `web/src/data/venues.json` and optionally upload to Firestore.

Usage:
    # Build local web snapshot only:
    python3 pipeline/seed_firestore.py --local-only

    # Upload to Firestore (requires GOOGLE_APPLICATION_CREDENTIALS or firebase-service-account.json):
    python3 pipeline/seed_firestore.py
"""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VENUES_DIR = ROOT / "data" / "venues"
WEB_SNAPSHOT = ROOT / "web" / "src" / "data" / "venues.json"


def load_venues() -> list[dict]:
    if not VENUES_DIR.exists():
        return []
    venues = []
    for f in sorted(VENUES_DIR.glob("*.json")):
        venues.append(json.loads(f.read_text(encoding="utf-8")))
    return venues


def export_web_snapshot(venues: list[dict]) -> None:
    WEB_SNAPSHOT.parent.mkdir(parents=True, exist_ok=True)
    WEB_SNAPSHOT.write_text(json.dumps(venues, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Exported {len(venues)} venues to {WEB_SNAPSHOT}")


def upload_to_firestore(venues: list[dict]) -> None:
    import firebase_admin
    from firebase_admin import credentials, firestore

    cred_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS") or str(ROOT / "firebase-service-account.json")
    if not Path(cred_path).exists():
        raise SystemExit(
            f"Firebase service account JSON not found at {cred_path}. "
            "Set GOOGLE_APPLICATION_CREDENTIALS or run with --local-only."
        )

    if not firebase_admin._apps:
        firebase_admin.initialize_app(credentials.Certificate(cred_path))

    db = firestore.client()
    batch = db.batch()
    for idx, venue in enumerate(venues, start=1):
        ref = db.collection("venues").document(venue["id"])
        batch.set(ref, venue)
        if idx % 400 == 0:
            batch.commit()
            batch = db.batch()
    batch.commit()
    print(f"Uploaded {len(venues)} venues to Firestore collection `venues`.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Export venues to web snapshot and Firestore")
    parser.add_argument("--local-only", action="store_true", help="Only write web/src/data/venues.json")
    args = parser.parse_args()

    venues = load_venues()
    if not venues:
        raise SystemExit("No venue JSON files found in data/venues/. Run gemma_pipeline.py first.")

    export_web_snapshot(venues)
    if not args.local_only:
        upload_to_firestore(venues)


if __name__ == "__main__":
    main()
