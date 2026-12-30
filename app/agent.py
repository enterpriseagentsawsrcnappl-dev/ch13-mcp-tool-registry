"""A plain function-calling loop over the gateway (no approval gate, so no LangGraph here).

The agent lists the tools its allowlist allows, asks the planner which of them fit the task,
and calls each one through the gateway. The planner only sees read-only tools: writes run
only from an explicit API or MCP call, never from model text.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from app.gateway import ToolGateway
from app.llm import ToolPlanner


@dataclass
class AgentRun:
    agent_id: str
    tools_listed: list[str]
    steps: list[dict[str, Any]] = field(default_factory=list)
    summary: str = ""


class RegistryAgent:
    def __init__(self, gateway: ToolGateway, planner: ToolPlanner) -> None:
        self._gateway = gateway
        self._planner = planner

    def run(self, agent_id: str, task: str, trace_id: str | None = None) -> AgentRun:
        visible = self._gateway.list_tools(agent_id)
        read_only = [t["name"] for t in visible if t["risk"] == "read_only"]
        run = AgentRun(agent_id=agent_id, tools_listed=[t["name"] for t in visible])
        for name, arguments in self._planner.plan(task, read_only):
            result = self._gateway.invoke(agent_id, name, arguments, trace_id=trace_id)
            run.steps.append({"tool": name, "outcome": result.outcome, "error_code": result.error_code,
                              "output": result.output})
        ok = [s for s in run.steps if s["outcome"] == "succeeded"]
        run.summary = (f"{len(ok)} of {len(run.steps)} tool calls succeeded" if run.steps
                       else "no read-only tool fits this task")
        return run
