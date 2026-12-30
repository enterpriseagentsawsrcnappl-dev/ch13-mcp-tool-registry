from app import tools
from app.store import MemoryStore
from app.seed import seed


def test_mask_sensitive_hides_email_and_phone():
    masked = tools.mask_sensitive("Contact jane.doe@example.com or +1 555 010 9999 today")
    assert "jane.doe" not in masked and "555" not in masked
    assert "[email]" in masked and "[phone]" in masked


def test_knowledge_search_ranks_by_matched_terms(store):
    tools.bind_store(store)
    hits = tools.knowledge_search("expense receipts approver")["hits"]
    assert hits[0]["doc_id"] == "doc-expense-01"
    assert hits[0]["score"] > 0


def test_knowledge_search_respects_top_k(store):
    tools.bind_store(store)
    assert len(tools.knowledge_search("leave expense vpn approval", top_k=1)["hits"]) == 1


def test_tickets_search_filters_by_status(store):
    tools.bind_store(store)
    open_only = tools.tickets_search("o", status="open")["tickets"]
    assert open_only and all(t["status"] == "open" for t in open_only)


def test_tickets_create_masks_title_before_storage(store):
    tools.bind_store(store)
    result = tools.tickets_create(title="Call jane.doe@example.com about VPN", idempotency_key="key-masking-01")
    stored = store.get("ticket", result["ticket_id"])
    assert "jane.doe" not in stored["title"]


def test_default_store_is_seeded_when_not_bound(monkeypatch):
    monkeypatch.setattr(tools, "_store", None)
    monkeypatch.setattr(tools, "build_store", lambda url: MemoryStore())
    assert tools.tickets_search("printer")["tickets"][0]["id"] == "TCK-1001"
