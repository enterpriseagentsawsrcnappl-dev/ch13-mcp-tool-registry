import json

import pytest

from app.gateway import ToolGateway
from app.store import MemoryStore
from tests.unit.conftest import CountingTransport

SUPPORT = "support-agent"
REPORTING = "reporting-agent"


def _gateway_with(registry, store, transport, tool_name, sinks=None):
    return ToolGateway(registry, store, transports={"in_process": transport, "stdio": transport, "http": transport},
                       sinks=sinks)


def _call_records(store):
    return store.list("call")


# --- acceptance: a tool not on the agent's allowlist is never listed and never callable


def test_tool_not_on_allowlist_is_never_listed(gateway):
    names = {t["name"] for t in gateway.list_tools(REPORTING)}
    assert names == {"tickets.search"}


def test_unknown_agent_gets_no_tools(gateway):
    assert gateway.list_tools("nobody") == []
    assert gateway.allowed_tools("nobody") == []


def test_tool_not_on_allowlist_is_never_callable(registry, store):
    transport = CountingTransport(reply={"hits": []})
    gw = _gateway_with(registry, store, transport, "knowledge.search")
    result = gw.invoke(REPORTING, "knowledge.search", {"query": "leave"})
    assert result.outcome == "denied" and result.error_code == "TOOL_NOT_ALLOWED"
    assert transport.calls == []


def test_unknown_tool_is_denied_with_the_same_code_as_not_allowed(gateway):
    result = gateway.invoke(SUPPORT, "does.not.exist", {})
    assert result.outcome == "denied" and result.error_code == "TOOL_NOT_ALLOWED"


# --- acceptance: a schema-invalid input never reaches the server


@pytest.mark.parametrize("arguments", [
    {},                                              # missing required query
    {"query": ""},                                   # below minLength
    {"query": "ok", "extra": 1},                     # additionalProperties false
    {"query": "ok", "top_k": 99},                    # above maximum
])
def test_schema_invalid_input_never_reaches_server(registry, store, arguments):
    transport = CountingTransport(reply={"hits": []})
    gw = _gateway_with(registry, store, transport, "knowledge.search")
    result = gw.invoke(SUPPORT, "knowledge.search", arguments)
    assert result.outcome == "invalid" and result.error_code == "SCHEMA_INVALID"
    assert transport.calls == []


def test_invalid_idempotency_key_length_is_rejected_before_the_server(registry, store):
    transport = CountingTransport(reply={"ticket_id": "x", "status": "open", "created": True})
    gw = _gateway_with(registry, store, transport, "tickets.create")
    result = gw.invoke(SUPPORT, "tickets.create", {"title": "t", "idempotency_key": "short"})
    assert result.outcome == "invalid" and transport.calls == []


# --- acceptance: every call produces exactly one log record


def test_successful_call_writes_exactly_one_record(gateway, store):
    result = gateway.invoke(SUPPORT, "knowledge.search", {"query": "expense claim receipts"})
    assert result.outcome == "succeeded"
    records = _call_records(store)
    assert len(records) == 1
    assert records[0]["outcome"] == "succeeded" and records[0]["tool"] == "knowledge.search"


@pytest.mark.parametrize("agent,tool,arguments", [
    (SUPPORT, "knowledge.search", {}),          # invalid
    (REPORTING, "knowledge.search", {"query": "x"}),  # denied
    (SUPPORT, "nope.tool", {}),                 # unknown
])
def test_every_outcome_writes_exactly_one_record(gateway, store, agent, tool, arguments):
    gateway.invoke(agent, tool, arguments)
    assert len(_call_records(store)) == 1


def test_timeout_writes_exactly_one_record(registry, store):
    slow = CountingTransport(reply={"hits": []}, delay=0.5)
    gw = _gateway_with(registry, store, slow, "knowledge.search")
    spec = registry.get("knowledge.search").model_copy(update={"timeout_ms": 100})
    registry._tools["knowledge.search"] = spec
    result = gw.invoke(SUPPORT, "knowledge.search", {"query": "leave"})
    assert result.outcome == "failed" and result.error_code == "TOOL_TIMEOUT"
    assert len(_call_records(store)) == 1


def test_log_record_holds_argument_names_not_values(gateway, store):
    gateway.invoke(SUPPORT, "tickets.search", {"query": "jane.doe@example.com", "status": "open"})
    record = _call_records(store)[0]
    assert record["argument_keys"] == ["query", "status"]
    assert "jane.doe" not in json.dumps(record)


def test_log_record_carries_trace_id_and_duration(gateway, store):
    gateway.invoke(SUPPORT, "knowledge.search", {"query": "leave"}, trace_id="trace-123")
    record = _call_records(store)[0]
    assert record["trace_id"] == "trace-123" and record["duration_ms"] >= 0


def test_log_sink_receives_the_same_single_record(registry, store):
    emitted = []

    class Sink:
        def emit(self, record):
            emitted.append(record)

    gw = ToolGateway(registry, store, transports={"in_process": CountingTransport(reply={"hits": []})},
                     sinks=[Sink()])
    gw.invoke(SUPPORT, "knowledge.search", {"query": "leave"})
    assert len(emitted) == 1 and emitted[0]["tool"] == "knowledge.search"


# --- reliability: timeouts, retries, failures reported as failures


def test_read_only_tool_is_retried_once_then_reported_failed(registry, store):
    boom = CountingTransport(error=RuntimeError("connection reset"))
    gw = _gateway_with(registry, store, boom, "knowledge.search")
    result = gw.invoke(SUPPORT, "knowledge.search", {"query": "leave"})
    assert len(boom.calls) == 2
    assert result.outcome == "failed" and result.error_code == "TOOL_FAILED"


def test_write_tool_is_never_retried(registry, store):
    boom = CountingTransport(error=RuntimeError("connection reset"))
    gw = _gateway_with(registry, store, boom, "tickets.create")
    result = gw.invoke(SUPPORT, "tickets.create", {"title": "Printer", "idempotency_key": "key-0001-abcd"})
    assert len(boom.calls) == 1 and result.outcome == "failed"


def test_output_failing_output_schema_is_reported_failed(registry, store):
    bad = CountingTransport(reply={"wrong": True})
    gw = _gateway_with(registry, store, bad, "knowledge.search")
    result = gw.invoke(SUPPORT, "knowledge.search", {"query": "leave"})
    assert result.outcome == "failed" and result.error_code == "TOOL_OUTPUT_INVALID"
    assert result.output is None


def test_oversized_output_is_reported_failed(registry, store):
    big = CountingTransport(reply={"hits": [{"doc_id": "d", "title": "x" * 20000, "score": 1}]})
    gw = _gateway_with(registry, store, big, "knowledge.search")
    result = gw.invoke(SUPPORT, "knowledge.search", {"query": "leave"})
    assert result.error_code == "TOOL_OUTPUT_TOO_LARGE"


def test_missing_transport_is_reported_failed(registry, store):
    gw = ToolGateway(registry, store, transports={})
    result = gw.invoke(SUPPORT, "knowledge.search", {"query": "leave"})
    assert result.outcome == "failed" and result.error_code == "TRANSPORT_UNAVAILABLE"


def test_log_store_failure_is_raised_not_swallowed(registry, store):
    class Broken(MemoryStore):
        def put(self, kind, record):
            if kind == "call":
                raise OSError("log store down")
            return super().put(kind, record)

    gw = ToolGateway(registry, Broken(), transports={"in_process": CountingTransport(reply={"hits": []})})
    with pytest.raises(OSError):
        gw.invoke(SUPPORT, "knowledge.search", {"query": "leave"})


def test_successful_output_is_returned(gateway):
    result = gateway.invoke(SUPPORT, "tickets.search", {"query": "printer"})
    assert result.outcome == "succeeded"
    assert [t["id"] for t in result.output["tickets"]] == ["TCK-1001"]


# --- idempotent writes


def test_repeated_create_with_same_key_returns_same_ticket(gateway, store):
    args = {"title": "Laptop battery swelling", "idempotency_key": "key-1234-abcd"}
    first = gateway.invoke(SUPPORT, "tickets.create", args)
    second = gateway.invoke(SUPPORT, "tickets.create", args)
    assert first.output["created"] is True and second.output["created"] is False
    assert first.output["ticket_id"] == second.output["ticket_id"]
