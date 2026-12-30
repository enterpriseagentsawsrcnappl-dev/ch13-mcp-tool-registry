import asyncio

from app import mcp_server
from app.seed import seed
from app.store import MemoryStore


def _tool_names():
    return {t.name for t in asyncio.run(mcp_server.mcp.list_tools())}


def test_mcp_server_exposes_the_manifest_tools():
    assert _tool_names() == {"knowledge.search", "tickets.search", "tickets.create"}


def test_mcp_tool_call_uses_the_bound_store():
    store = MemoryStore()
    seed(store)
    mcp_server.bind_store(store)
    result = asyncio.run(mcp_server.mcp.call_tool("tickets.search", {"query": "vpn", "status": "any"}))
    assert "TCK-1002" in str(result)
