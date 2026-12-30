"""HTTP API for the MCP tool registry and gateway. Swagger UI at /docs, OpenAPI at /openapi.json."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app import mcp_server
from app import tools as domain
from app.agent import RegistryAgent
from app.config import Settings, get_settings
from app.gateway import ToolGateway
from app.llm import build_model
from app.registry import ManifestError, ToolRegistry, S3ManifestSource, parse_manifest
from app.seed import seed
from app.store import CloudWatchSink, LogSink, Store, build_store

PROJECT_ROOT = Path(__file__).resolve().parent.parent

app = FastAPI(
    title="MCP Tool Registry and Gateway (ch13)",
    version="0.1.0",
    description="Lists and calls tools for agents through one governed gateway. Each agent sees only the tools on its "
                "allowlist, every input is checked against the tool's JSON Schema before the call, and every call is recorded.",
)


class ErrorOut(BaseModel):
    code: str
    message: str


class ToolSummaryOut(BaseModel):
    name: str
    version: str
    risk: str
    description: str
    input_schema: dict[str, Any]


class InvokeIn(BaseModel):
    arguments: dict[str, Any] = Field(default_factory=dict, description="Arguments checked against the tool's input_schema.")


class InvokeOut(BaseModel):
    tool: str
    version: str | None
    outcome: str = Field(description="succeeded, denied, invalid or failed")
    output: dict[str, Any] | None
    error_code: str | None
    duration_ms: float


class AgentRunIn(BaseModel):
    task: str = Field(min_length=1, max_length=2000, examples=["Find the policy on expense claims"])


class AgentStepOut(BaseModel):
    tool: str
    outcome: str
    error_code: str | None
    output: dict[str, Any] | None


class AgentRunOut(BaseModel):
    agent_id: str
    tools_listed: list[str]
    steps: list[AgentStepOut]
    summary: str


class ManifestCheckOut(BaseModel):
    valid: bool
    tool_count: int
    errors: list[str]


class CallOut(BaseModel):
    agent_id: str
    tool: str | None
    version: str | None
    outcome: str
    error_code: str | None
    duration_ms: float
    argument_keys: list[str]
    trace_id: str | None
    logged_at: str


_state: dict[str, Any] = {}


def build_state(settings: Settings, store: Store | None = None) -> dict[str, Any]:
    """Wires the store, manifest, gateway and agent. Used by startup and by tests."""
    store = store or build_store(settings.database_url)
    seed(store)
    domain.bind_store(store)
    mcp_server.bind_store(store)
    if settings.manifest_s3_bucket and settings.manifest_s3_key:
        source = S3ManifestSource(settings.manifest_s3_bucket, settings.manifest_s3_key,
                                  settings.manifest_s3_version_id, settings.aws_region)
        registry = ToolRegistry.from_text(source.read_text())
    else:
        path = Path(settings.manifest_path)
        registry = ToolRegistry.from_file(path if path.is_absolute() else PROJECT_ROOT / path)
    sinks: list[LogSink] = []
    if settings.log_sink == "cloudwatch":
        sinks.append(CloudWatchSink(settings.cloudwatch_log_group, settings.cloudwatch_log_stream, settings.aws_region))
    gateway = ToolGateway(registry, store, sinks=sinks)
    return {"store": store, "gateway": gateway, "agent": RegistryAgent(gateway, build_model(settings.model_provider))}


def get_gateway() -> ToolGateway:
    return _state["gateway"]


def get_agent_id(request: Request) -> str:
    """The calling agent comes from the X-Agent-Id header set by the platform, never from the body."""
    agent_id = request.headers.get("X-Agent-Id")
    if not agent_id:
        raise HTTPException(status_code=401, detail={"code": "unauthenticated", "message": "X-Agent-Id header is required"})
    return agent_id


@app.on_event("startup")
def startup() -> None:
    _state.update(build_state(get_settings()))


@app.exception_handler(HTTPException)
async def http_error(request: Request, exc: HTTPException) -> JSONResponse:
    detail = exc.detail if isinstance(exc.detail, dict) else {"code": "error", "message": str(exc.detail)}
    return JSONResponse(status_code=exc.status_code, content=detail)


@app.get("/health/live", tags=["health"], summary="Liveness probe")
def live() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/health/ready", tags=["health"], summary="Readiness probe")
def ready() -> dict[str, Any]:
    settings = get_settings()
    return {"status": "ok", "store": "postgres" if settings.database_url else "memory",
            "tools_loaded": len(get_gateway().registry), "log_sink": settings.log_sink}


@app.get("/v1/tools", response_model=list[ToolSummaryOut], tags=["tools"],
         summary="List the tools on the calling agent's allowlist", responses={401: {"model": ErrorOut}})
def list_tools(agent_id: str = Depends(get_agent_id)) -> list[ToolSummaryOut]:
    return [ToolSummaryOut(**t) for t in get_gateway().list_tools(agent_id)]


@app.get("/v1/tools/{name}", response_model=ToolSummaryOut, tags=["tools"],
         summary="Describe one tool the calling agent may use",
         responses={401: {"model": ErrorOut}, 403: {"model": ErrorOut}})
def describe_tool(name: str, agent_id: str = Depends(get_agent_id)) -> ToolSummaryOut:
    for tool in get_gateway().list_tools(agent_id):
        if tool["name"] == name:
            return ToolSummaryOut(**tool)
    raise HTTPException(status_code=403, detail={"code": "TOOL_NOT_ALLOWED", "message": "tool is not on this agent's allowlist"})


@app.post("/v1/tools/{name}/invoke", response_model=InvokeOut, tags=["tools"],
          summary="Call a tool through the gateway (schema check, timeout, one log record)",
          responses={401: {"model": ErrorOut}, 403: {"model": ErrorOut}, 422: {"model": ErrorOut},
                     502: {"model": ErrorOut}})
def invoke_tool(name: str, body: InvokeIn, request: Request, agent_id: str = Depends(get_agent_id)) -> InvokeOut:
    result = get_gateway().invoke(agent_id, name, body.arguments, trace_id=request.headers.get("X-Trace-Id"))
    status_for = {"denied": 403, "invalid": 422, "failed": 502}
    if result.outcome in status_for:
        raise HTTPException(status_code=status_for[result.outcome],
                            detail={"code": result.error_code or "error", "message": result.message})
    return InvokeOut(tool=result.tool, version=result.version, outcome=result.outcome, output=result.output,
                     error_code=result.error_code, duration_ms=round(result.duration_ms, 2))


@app.post("/v1/agent/runs", response_model=AgentRunOut, tags=["agent"],
          summary="Run the read-only planning loop for a task, limited to the agent's allowlist",
          responses={401: {"model": ErrorOut}})
def run_agent(body: AgentRunIn, request: Request, agent_id: str = Depends(get_agent_id)) -> AgentRunOut:
    run = _state["agent"].run(agent_id, body.task, trace_id=request.headers.get("X-Trace-Id"))
    return AgentRunOut(agent_id=run.agent_id, tools_listed=run.tools_listed,
                       steps=[AgentStepOut(**s) for s in run.steps], summary=run.summary)


@app.post("/v1/manifest/validate", response_model=ManifestCheckOut, tags=["manifest"],
          summary="Check a tool manifest before publishing it (unknown fields and missing schemas fail)")
def validate_manifest(body: dict[str, Any]) -> ManifestCheckOut:
    try:
        manifest = parse_manifest(body)
    except ManifestError as exc:
        return ManifestCheckOut(valid=False, tool_count=0, errors=exc.errors)
    return ManifestCheckOut(valid=True, tool_count=len(manifest.tools), errors=[])


@app.get("/v1/calls", response_model=list[CallOut], tags=["audit"],
         summary="Call log for security reviewers, newest last; optionally filtered by agent")
def list_calls(agent_id: str | None = None) -> list[CallOut]:
    rows = [r for r in _state["store"].list("call") if agent_id is None or r["agent_id"] == agent_id]
    return [CallOut(**r) for r in rows]
