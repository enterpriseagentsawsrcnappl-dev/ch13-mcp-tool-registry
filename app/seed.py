"""Synthetic demo data only: fake documents, tickets and agent allowlists."""

from __future__ import annotations

from app.store import Store

DOCUMENTS = [
    {"id": "doc-leave-01", "title": "Leave policy summary", "body": "Staff accrue leave monthly. Leave requests need manager approval."},
    {"id": "doc-expense-01", "title": "Expense claim how-to", "body": "Attach receipts to each expense claim. Claims over the limit need a second approver."},
    {"id": "doc-vpn-01", "title": "Remote access article", "body": "Use the corporate VPN client. Reset the VPN token after a device change."},
]

TICKETS = [
    {"id": "TCK-1001", "title": "Printer offline on floor 2", "status": "open", "priority": "normal", "idempotency_key": None},
    {"id": "TCK-1002", "title": "VPN token reset request", "status": "closed", "priority": "high", "idempotency_key": None},
    {"id": "TCK-1003", "title": "Expense claim rejected", "status": "open", "priority": "low", "idempotency_key": None},
]

# Deny by default: an agent that is not listed here gets no tools.
ALLOWLISTS = {
    "support-agent": ["knowledge.search", "tickets.search", "tickets.create"],
    "reporting-agent": ["tickets.search"],
}


def seed(store: Store) -> None:
    """Idempotent: records are written with fixed ids, so re-seeding replaces them."""
    for doc in DOCUMENTS:
        store.put("document", doc)
    for ticket in TICKETS:
        store.put("ticket", ticket)
    for agent_id, tools in ALLOWLISTS.items():
        store.put("allowlist", {"id": agent_id, "tools": tools})
