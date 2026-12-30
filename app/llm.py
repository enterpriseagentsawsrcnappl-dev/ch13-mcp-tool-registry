"""Model adapter. The agent asks the model which read-only tools to call for a task.

OfflineModel is the deterministic default and the only provider implemented here. It never
plans a write: writes happen only through an explicit API or MCP call (see README).
"""

from __future__ import annotations

import hashlib
from typing import Protocol


class ToolPlanner(Protocol):
    def plan(self, task: str, tool_names: list[str]) -> list[tuple[str, dict]]: ...


class OfflineModel:
    def plan(self, task: str, tool_names: list[str]) -> list[tuple[str, dict]]:
        text = task.strip()
        lowered = text.lower()
        calls: list[tuple[str, dict]] = []
        if "ticket" in lowered and "tickets.search" in tool_names:
            calls.append(("tickets.search", {"query": text[:200], "status": "any"}))
        if any(word in lowered for word in ("policy", "article", "how", "document")) and "knowledge.search" in tool_names:
            calls.append(("knowledge.search", {"query": text[:200], "top_k": 3}))
        return calls


def idempotency_key_for(agent_id: str, task: str) -> str:
    """Stable key for a task, used when a caller wants replay-safe writes."""
    return "agt-" + hashlib.sha256(f"{agent_id}:{task}".encode()).hexdigest()[:32]


def build_model(provider: str) -> ToolPlanner:
    if provider == "offline":
        return OfflineModel()
    raise ValueError(f"model provider '{provider}' is not implemented in this project")
