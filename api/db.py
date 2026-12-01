"""Document database adapter (MongoDB via pymongo, with local JSON fallback for dev).

Set `MONGO_URI` in environment to connect directly to MongoDB Atlas or Honkio's MongoDB.
Without `MONGO_URI`, stores documents in memory + reads `web/src/data/venues.json`.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any, Optional

ROOT = Path(__file__).resolve().parent.parent
VENUES_SNAPSHOT = ROOT / "web" / "src" / "data" / "venues.json"


class InMemoryCollection:
    def __init__(self, initial: Optional[list[dict[str, Any]]] = None) -> None:
        self._docs: list[dict[str, Any]] = list(initial or [])

    def find(self, query: Optional[dict[str, Any]] = None) -> list[dict[str, Any]]:
        if not query:
            return list(self._docs)
        return [d for d in self._docs if all(d.get(k) == v for k, v in query.items())]

    def find_one(self, query: dict[str, Any]) -> Optional[dict[str, Any]]:
        for d in self._docs:
            if all(d.get(k) == v for k, v in query.items()):
                return d
        return None

    def insert_one(self, doc: dict[str, Any]) -> None:
        self._docs.append(dict(doc))

    def delete_one(self, query: dict[str, Any]) -> None:
        for idx, d in enumerate(self._docs):
            if all(d.get(k) == v for k, v in query.items()):
                self._docs.pop(idx)
                return

    def delete_many(self, query: dict[str, Any]) -> None:
        self._docs = [
            d for d in self._docs if not all(d.get(k) == v for k, v in query.items())
        ]


class Database:
    def __init__(self) -> None:
        mongo_uri = os.getenv("MONGO_URI")
        if mongo_uri:
            from pymongo import MongoClient  # type: ignore

            client = MongoClient(mongo_uri)
            db_name = os.getenv("MONGO_DB", "gou_lahetti")
            self._mongo_db = client[db_name]
            self.backend = "mongodb"
        else:
            self._mongo_db = None
            self.backend = "memory"
            venues_seed = (
                json.loads(VENUES_SNAPSHOT.read_text(encoding="utf-8"))
                if VENUES_SNAPSHOT.exists()
                else []
            )
            self._collections: dict[str, InMemoryCollection] = {
                "venues": InMemoryCollection(venues_seed),
                "orders": InMemoryCollection(),
                "sessions": InMemoryCollection(),
                "couriers": InMemoryCollection(),
                "users": InMemoryCollection(
                    [
                        {
                            "id": "usr-demo-1",
                            "email": "demo@gou.fi",
                            "password": "demo",
                            "role": "customer",
                            "name": "Demo Asiakas",
                        }
                    ]
                ),
            }

    def collection(self, name: str) -> Any:
        if self._mongo_db is not None:
            return self._mongo_db[name]
        if name not in self._collections:
            self._collections[name] = InMemoryCollection()
        return self._collections[name]


db = Database()
