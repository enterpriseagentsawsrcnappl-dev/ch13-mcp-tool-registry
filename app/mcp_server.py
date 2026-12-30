"""MCP server exposing the same domain tools (Model Context Protocol, official SDK, FastMCP).

Run over stdio for an MCP client:  python -m app.mcp_server
Tool names match the manifest. Writes are explicit MCP calls, as they are over REST.
"""

from __future__ import annotations

from typing import Any

from mcp.server.fastmcp import FastMCP

from app import tools as domain
from app.store import Store

mcp = FastMCP("tool-registry")


def bind_store(store: Store) -> None:
    domain.bind_store(store)


@mcp.tool(name="knowledge.search")
def knowledge_search(query: str, top_k: int = 5) -> dict[str, Any]:
    """Keyword search over synthetic policy documents. Returns ids and scores."""
    return domain.knowledge_search(query=query, top_k=top_k)


@mcp.tool(name="tickets.search")
def tickets_search(query: str, status: str = "any") -> dict[str, Any]:
    """Search synthetic service tickets by title text and status. Read-only."""
    return domain.tickets_search(query=query, status=status)


@mcp.tool(name="tickets.create")
def tickets_create(title: str, idempotency_key: str, priority: str = "normal") -> dict[str, Any]:
    """Open a synthetic ticket. The same idempotency_key returns the same ticket."""
    return domain.tickets_create(title=title, idempotency_key=idempotency_key, priority=priority)


if __name__ == "__main__":
    mcp.run()
