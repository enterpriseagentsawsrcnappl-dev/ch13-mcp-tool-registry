import pytest
from fastapi.testclient import TestClient

from app import main
from app.config import Settings
from app.store import MemoryStore

SUPPORT = {"X-Agent-Id": "support-agent"}
REPORTING = {"X-Agent-Id": "reporting-agent"}


@pytest.fixture
def client():
    main._state.update(main.build_state(Settings(model_provider="offline"), store=MemoryStore()))
    return TestClient(main.app)


def test_health(client):
    assert client.get("/health/live").json() == {"status": "ok"}


def test_ready_reports_tool_count(client):
    body = client.get("/health/ready").json()
    assert body["tools_loaded"] == 3 and body["store"] == "memory"


def test_missing_agent_header_is_unauthenticated(client):
    r = client.get("/v1/tools")
    assert r.status_code == 401 and r.json()["code"] == "unauthenticated"


def test_list_tools_shows_only_the_allowlist(client):
    names = [t["name"] for t in client.get("/v1/tools", headers=REPORTING).json()]
    assert names == ["tickets.search"]


def test_describe_tool_not_on_allowlist_is_forbidden(client):
    r = client.get("/v1/tools/knowledge.search", headers=REPORTING)
    assert r.status_code == 403 and r.json()["code"] == "TOOL_NOT_ALLOWED"


def test_invoke_succeeds_and_returns_output(client):
    r = client.post("/v1/tools/tickets.search/invoke", json={"arguments": {"query": "printer"}}, headers=SUPPORT)
    body = r.json()
    assert r.status_code == 200 and body["outcome"] == "succeeded"
    assert body["output"]["tickets"][0]["id"] == "TCK-1001"


def test_invoke_schema_invalid_returns_422_envelope(client):
    r = client.post("/v1/tools/tickets.search/invoke", json={"arguments": {}}, headers=SUPPORT)
    assert r.status_code == 422 and r.json()["code"] == "SCHEMA_INVALID"


def test_invoke_denied_returns_403_and_writes_a_log(client):
    r = client.post("/v1/tools/knowledge.search/invoke", json={"arguments": {"query": "leave"}}, headers=REPORTING)
    assert r.status_code == 403
    calls = client.get("/v1/calls", params={"agent_id": "reporting-agent"}).json()
    assert len(calls) == 1 and calls[0]["error_code"] == "TOOL_NOT_ALLOWED"


def test_create_ticket_is_idempotent_over_http(client):
    body = {"arguments": {"title": "Badge reader faulty", "idempotency_key": "key-http-0001"}}
    first = client.post("/v1/tools/tickets.create/invoke", json=body, headers=SUPPORT).json()
    second = client.post("/v1/tools/tickets.create/invoke", json=body, headers=SUPPORT).json()
    assert first["output"]["ticket_id"] == second["output"]["ticket_id"]


def test_agent_run_endpoint_returns_steps(client):
    r = client.post("/v1/agent/runs", json={"task": "Find the policy on expense claims"}, headers=SUPPORT)
    body = r.json()
    assert r.status_code == 200 and body["steps"][0]["tool"] == "knowledge.search"


def test_agent_run_rejects_empty_task(client):
    r = client.post("/v1/agent/runs", json={"task": ""}, headers=SUPPORT)
    assert r.status_code == 422


def test_manifest_validate_reports_unknown_field(client, manifest_data):
    manifest_data["tools"][0]["owner_team"] = "x"
    body = client.post("/v1/manifest/validate", json=manifest_data).json()
    assert body["valid"] is False and any("owner_team" in e for e in body["errors"])


def test_manifest_validate_accepts_shipped_manifest(client, manifest_data):
    body = client.post("/v1/manifest/validate", json=manifest_data).json()
    assert body == {"valid": True, "tool_count": 3, "errors": []}


def test_openapi_documents_every_route(client):
    spec = client.get("/openapi.json").json()
    for path in ("/v1/tools", "/v1/tools/{name}", "/v1/tools/{name}/invoke", "/v1/agent/runs",
                 "/v1/manifest/validate", "/v1/calls"):
        assert path in spec["paths"]
        assert "summary" in next(iter(spec["paths"][path].values()))
