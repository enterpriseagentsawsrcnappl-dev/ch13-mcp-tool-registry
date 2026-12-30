"""Domain tools: the only place side effects happen.

Each function is referenced by the manifest (module app.tools, function name) for the
in-process transport, and is also exposed through app/mcp_server.py. Arguments are already
validated against the manifest schema when these run. The default store is seeded with
synthetic data.
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any

from app.config import get_settings
from app.store import Store, build_store
from app.seed import seed

_store: Store | None = None
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_PHONE = re.compile(r"\+?\d[\d\s().-]{7,}\d")


def bind_store(store: Store) -> None:
    global _store
    _store = store


def _s() -> Store:
    global _store
    if _store is None:
        store = build_store(get_settings().database_url)
        seed(store)
        bind_store(store)
    assert _store is not None
    return _store


def mask_sensitive(text: str) -> str:
    """Mask email addresses and phone-like numbers before text is stored or returned."""
    return _PHONE.sub("[phone]", _EMAIL.sub("[email]", text))


def knowledge_search(query: str, top_k: int = 5) -> dict[str, Any]:
    terms = {t for t in re.findall(r"[a-z0-9]+", query.lower()) if len(t) > 2}
    hits = []
    for doc in _s().list("document"):
        words = set(re.findall(r"[a-z0-9]+", (doc["title"] + " " + doc["body"]).lower()))
        matched = len(terms & words)
        if matched:
            hits.append({"doc_id": doc["id"], "title": doc["title"], "score": round(matched / max(len(terms), 1), 3)})
    hits.sort(key=lambda h: (-h["score"], h["doc_id"]))
    return {"hits": hits[:top_k]}


def tickets_search(query: str, status: str = "any") -> dict[str, Any]:
    needle = query.lower()
    found = [
        {"id": t["id"], "title": t["title"], "status": t["status"], "priority": t["priority"]}
        for t in _s().list("ticket")
        if needle in t["title"].lower() and status in ("any", t["status"])
    ]
    return {"tickets": found}


def tickets_create(title: str, idempotency_key: str, priority: str = "normal") -> dict[str, Any]:
    store = _s()
    for existing in store.list("ticket"):
        if existing.get("idempotency_key") == idempotency_key:
            return {"ticket_id": existing["id"], "status": existing["status"], "created": False}
    record = store.put("ticket", {
        "title": mask_sensitive(title),
        "priority": priority,
        "status": "open",
        "idempotency_key": idempotency_key,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"ticket_id": record["id"], "status": "open", "created": True}
