"""Tool gateway: the only path from an agent to a tool (PRD FR2-FR5).

Checks for every call, in order:
  1. allowlist: the tool must be on the calling agent's allowlist (deny by default)
  2. input schema: arguments are validated before any transport is touched
  3. transport call with a hard timeout; read-only tools get one retry, writes none
  4. output size and output schema are checked; a failed check is reported as failed
Every call writes exactly one record (no argument values, only argument names).

Transports: in_process (imports the function named in the manifest), stdio and http
(MCP client sessions from the official Python SDK).
"""

from __future__ import annotations

import asyncio
import concurrent.futures as cf
import importlib
import json
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Protocol

from jsonschema import Draft202012Validator
from jsonschema.exceptions import ValidationError

from app.registry import ToolRegistry, ToolSpec
from app.store import LogSink, Store

MAX_ATTEMPTS_READ_ONLY = 2
_POOL = cf.ThreadPoolExecutor(max_workers=8, thread_name_prefix="tool")


class ToolError(RuntimeError):
    """A tool server reported an error result (isError) or returned nothing usable."""


@dataclass(frozen=True)
class CallResult:
    tool: str
    version: str | None
    outcome: str            # succeeded | denied | invalid | failed
    output: dict[str, Any] | None
    error_code: str | None
    message: str
    duration_ms: float


class Transport(Protocol):
    def call(self, spec: ToolSpec, arguments: dict[str, Any]) -> Any: ...


class InProcessTransport:
    def call(self, spec: ToolSpec, arguments: dict[str, Any]) -> Any:
        assert spec.module and spec.function
        fn = getattr(importlib.import_module(spec.module), spec.function)
        return fn(**arguments)


def _mcp_result(result: Any) -> Any:
    if result.isError:
        raise ToolError("tool server returned an error result")
    if result.structuredContent is not None:
        return result.structuredContent
    texts = [c.text for c in result.content if getattr(c, "type", "") == "text"]
    if not texts:
        raise ToolError("tool server returned no structured content")
    return json.loads(texts[0])


class StdioTransport:
    """Starts the manifest command as a local MCP server and calls one tool over stdio."""

    def call(self, spec: ToolSpec, arguments: dict[str, Any]) -> Any:
        from mcp import ClientSession
        from mcp.client.stdio import StdioServerParameters, stdio_client

        assert spec.command
        params = StdioServerParameters(command=spec.command[0], args=spec.command[1:])

        async def run() -> Any:
            async with stdio_client(params) as (read, write):
                async with ClientSession(read, write) as session:
                    await session.initialize()
                    return _mcp_result(await session.call_tool(spec.name, arguments))

        return asyncio.run(asyncio.wait_for(run(), timeout=spec.timeout_ms / 1000))


class HttpTransport:
    """Calls one tool on a streamable HTTP MCP endpoint. Not exercised offline (needs a server)."""

    def call(self, spec: ToolSpec, arguments: dict[str, Any]) -> Any:
        from mcp import ClientSession
        from mcp.client.streamable_http import streamablehttp_client

        assert spec.url

        async def run() -> Any:
            async with streamablehttp_client(spec.url, timeout=spec.timeout_ms / 1000) as (read, write, _):
                async with ClientSession(read, write) as session:
                    await session.initialize()
                    return _mcp_result(await session.call_tool(spec.name, arguments))

        return asyncio.run(asyncio.wait_for(run(), timeout=spec.timeout_ms / 1000))


def default_transports() -> dict[str, Transport]:
    return {"in_process": InProcessTransport(), "stdio": StdioTransport(), "http": HttpTransport()}


class ToolGateway:
    def __init__(self, registry: ToolRegistry, store: Store, transports: dict[str, Transport] | None = None,
                 sinks: list[LogSink] | None = None) -> None:
        self._registry = registry
        self._store = store
        self._transports = transports if transports is not None else default_transports()
        self._sinks = sinks or []

    @property
    def registry(self) -> ToolRegistry:
        return self._registry

    def allowed_tools(self, agent_id: str) -> list[str]:
        record = self._store.get("allowlist", agent_id)
        if not record:
            return []
        return sorted(name for name in record.get("tools", []) if self._registry.get(name) is not None)

    def list_tools(self, agent_id: str) -> list[dict[str, Any]]:
        out = []
        for name in self.allowed_tools(agent_id):
            spec = self._registry.get(name)
            assert spec is not None
            out.append({"name": spec.name, "version": spec.version, "risk": spec.risk,
                        "description": spec.description, "input_schema": spec.input_schema})
        return out

    def invoke(self, agent_id: str, tool_name: str, arguments: dict[str, Any], trace_id: str | None = None) -> CallResult:
        started = time.perf_counter()
        spec = self._registry.get(tool_name)
        result: CallResult | None = None
        try:
            result = self._run(agent_id, tool_name, arguments, spec, started)
            return result
        except Exception as exc:  # the gateway itself failed: report it, never as success
            result = CallResult(tool_name, spec.version if spec else None, "failed", None, "GATEWAY_ERROR",
                                type(exc).__name__, _ms(started))
            return result
        finally:
            self._log(agent_id, result, arguments, trace_id)

    def _run(self, agent_id: str, tool_name: str, arguments: dict[str, Any], spec: ToolSpec | None,
             started: float) -> CallResult:
        if spec is None or tool_name not in self.allowed_tools(agent_id):
            # Same answer for unknown and not-allowed names, so the registry is not probed.
            return CallResult(tool_name, None, "denied", None, "TOOL_NOT_ALLOWED",
                              "tool is not on this agent's allowlist", _ms(started))

        try:
            Draft202012Validator(spec.input_schema).validate(arguments)
        except ValidationError as exc:
            location = "/".join(str(p) for p in exc.absolute_path) or "arguments"
            return CallResult(spec.name, spec.version, "invalid", None, "SCHEMA_INVALID",
                              f"{location}: {exc.message[:160]}", _ms(started))

        transport = self._transports.get(spec.transport)
        if transport is None:
            return CallResult(spec.name, spec.version, "failed", None, "TRANSPORT_UNAVAILABLE",
                              f"no {spec.transport} transport is configured", _ms(started))

        attempts = MAX_ATTEMPTS_READ_ONLY if spec.risk == "read_only" else 1
        output: Any = None
        for attempt in range(1, attempts + 1):
            try:
                output = _POOL.submit(transport.call, spec, arguments).result(timeout=spec.timeout_ms / 1000)
                break
            except (TimeoutError, cf.TimeoutError):
                return CallResult(spec.name, spec.version, "failed", None, "TOOL_TIMEOUT",
                                  f"no answer within {spec.timeout_ms} ms", _ms(started))
            except Exception as exc:  # transport or tool error; retried only for read-only tools
                if attempt == attempts:
                    return CallResult(spec.name, spec.version, "failed", None, "TOOL_FAILED",
                                      type(exc).__name__, _ms(started))

        encoded = json.dumps(output, default=str).encode()
        if len(encoded) > spec.max_output_bytes:
            return CallResult(spec.name, spec.version, "failed", None, "TOOL_OUTPUT_TOO_LARGE",
                              "output exceeds max_output_bytes", _ms(started))
        try:
            Draft202012Validator(spec.output_schema).validate(json.loads(encoded))
        except ValidationError:
            return CallResult(spec.name, spec.version, "failed", None, "TOOL_OUTPUT_INVALID",
                              "output does not match output_schema", _ms(started))
        return CallResult(spec.name, spec.version, "succeeded", json.loads(encoded), None, "ok", _ms(started))

    def _log(self, agent_id: str, result: CallResult | None, arguments: dict[str, Any], trace_id: str | None) -> None:
        record = {
            "agent_id": agent_id,
            "tool": result.tool if result else None,
            "version": result.version if result else None,
            "outcome": result.outcome if result else "failed",
            "error_code": result.error_code if result else "GATEWAY_ERROR",
            "duration_ms": round(result.duration_ms, 2) if result else 0.0,
            "argument_keys": sorted(arguments) if isinstance(arguments, dict) else [],
            "trace_id": trace_id,
            "logged_at": datetime.now(timezone.utc).isoformat(),
        }
        self._store.put("call", record)
        for sink in self._sinks:
            sink.emit(record)


def _ms(started: float) -> float:
    return (time.perf_counter() - started) * 1000
