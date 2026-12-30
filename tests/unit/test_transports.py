"""Transports and AWS adapters. Local MCP subprocess only; no network, no AWS calls."""

import sys

from app.gateway import StdioTransport, ToolGateway
from app.registry import S3ManifestSource, ToolRegistry
from app.store import CloudWatchSink, MemoryStore
from app.seed import seed
from tests.unit.conftest import MANIFEST_PATH, ROOT
import json


def _stdio_registry():
    data = json.loads(MANIFEST_PATH.read_text())
    tool = data["tools"][1]  # tickets.search
    tool["transport"] = "stdio"
    del tool["module"], tool["function"]
    tool["command"] = [sys.executable, "-m", "app.mcp_server"]
    return ToolRegistry.from_text(json.dumps(data))


def test_stdio_transport_calls_the_mcp_server_as_a_subprocess(monkeypatch):
    monkeypatch.chdir(ROOT)
    store = MemoryStore()
    seed(store)
    gw = ToolGateway(_stdio_registry(), store, transports={"stdio": StdioTransport()})
    result = gw.invoke("reporting-agent", "tickets.search", {"query": "printer"})
    assert result.outcome == "succeeded", result.message
    assert [t["id"] for t in result.output["tickets"]] == ["TCK-1001"]
    assert len(store.list("call")) == 1


def test_s3_manifest_source_requests_the_pinned_version():
    class FakeBody:
        def read(self):
            return b'{"manifest_version": "1.0", "tools": []}'

    class FakeS3:
        def __init__(self):
            self.kwargs = None

        def get_object(self, **kwargs):
            self.kwargs = kwargs
            return {"Body": FakeBody()}

    client = FakeS3()
    text = S3ManifestSource("example-bucket", "tools/manifest.json", "v-123", client=client).read_text()
    assert client.kwargs == {"Bucket": "example-bucket", "Key": "tools/manifest.json", "VersionId": "v-123"}
    assert ToolRegistry.from_text(text).names() == []


def test_cloudwatch_sink_puts_one_event_per_record():
    class FakeLogs:
        def __init__(self):
            self.events = []

        def put_log_events(self, **kwargs):
            self.events.append(kwargs)

    client = FakeLogs()
    sink = CloudWatchSink("/agentic/tool-registry", "gateway", client=client)
    sink.emit({"agent_id": "support-agent", "outcome": "succeeded"})
    assert len(client.events) == 1
    assert client.events[0]["logStreamName"] == "gateway"
    assert "support-agent" in client.events[0]["logEvents"][0]["message"]
