// Excerpts are copied line for line from the real files in this repository.
// Each excerpt is a block of consecutive lines; "..." is never used.

export interface CodeFile {
  path: string;
  role: string;
  excerpts: string[];
}

export const CODE_FILES: CodeFile[] = [
  {
    path: 'app/main.py',
    role: 'FastAPI routes. Every route has tags, a summary and response models. The calling agent comes from the header, never from the body.',
    excerpts: [
      `def get_agent_id(request: Request) -> str:
    agent_id = request.headers.get("X-Agent-Id")`,
      `    status_for = {"denied": 403, "invalid": 422, "failed": 502}`,
    ],
  },
  {
    path: 'app/gateway.py',
    role: 'The only path from an agent to a tool. It runs the checks in order and writes one call record in a finally block.',
    excerpts: [
      `        if spec is None or tool_name not in self.allowed_tools(agent_id):
            # Same answer for unknown and not-allowed names, so the registry is not probed.
            return CallResult(tool_name, None, "denied", None, "TOOL_NOT_ALLOWED",`,
      `            Draft202012Validator(spec.input_schema).validate(arguments)`,
      `        attempts = MAX_ATTEMPTS_READ_ONLY if spec.risk == "read_only" else 1`,
      `                output = _POOL.submit(transport.call, spec, arguments).result(timeout=spec.timeout_ms / 1000)`,
      `        finally:
            self._log(agent_id, result, arguments, trace_id)`,
    ],
  },
  {
    path: 'app/registry.py',
    role: 'The manifest contract. Unknown fields are rejected, and each schema must be a valid JSON Schema object.',
    excerpts: [
      `class ToolSpec(BaseModel):
    model_config = ConfigDict(extra="forbid")`,
      `    timeout_ms: int = Field(ge=100, le=30000)`,
    ],
  },
  {
    path: 'app/tools.py',
    role: 'Domain tools, the only place side effects happen. The REST routes and the MCP server both call these functions.',
    excerpts: [
      `def tickets_create(title: str, idempotency_key: str, priority: str = "normal") -> dict[str, Any]:
    store = _s()
    for existing in store.list("ticket"):`,
      `        "title": mask_sensitive(title),`,
    ],
  },
  {
    path: 'app/agent.py',
    role: 'A read-only planning loop. The planner is shown only the read-only tools on the caller\'s allowlist.',
    excerpts: [
      `        read_only = [t["name"] for t in visible if t["risk"] == "read_only"]
        for name, arguments in self._planner.plan(task, read_only):`,
    ],
  },
  {
    path: 'app/llm.py',
    role: 'The deterministic offline planner. It never proposes a write.',
    excerpts: [
      `        if "ticket" in lowered and "tickets.search" in tool_names:
            calls.append(("tickets.search", {"query": text[:200], "status": "any"}))`,
    ],
  },
  {
    path: 'app/store.py',
    role: 'The record store. MemoryStore serves tests and the local demo; PostgresStore keeps JSONB rows for the compose stack.',
    excerpts: [
      `def build_store(database_url: str | None) -> Store:
    return PostgresStore(database_url) if database_url else MemoryStore()`,
    ],
  },
  {
    path: 'app/mcp_server.py',
    role: 'The FastMCP server (stdio). It exposes the same tool names as the manifest.',
    excerpts: [
      `@mcp.tool(name="tickets.create")
def tickets_create(title: str, idempotency_key: str, priority: str = "normal") -> dict[str, Any]:`,
    ],
  },
  {
    path: 'app/seed.py',
    role: 'Synthetic documents, tickets and allowlists. An agent that is not listed gets no tools.',
    excerpts: [
      `# Deny by default: an agent that is not listed here gets no tools.
ALLOWLISTS = {`,
    ],
  },
  {
    path: 'app/config.py',
    role: 'Settings from TOOLREG_ environment variables. No secret is stored in code.',
    excerpts: [
      `class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="TOOLREG_", extra="ignore")`,
    ],
  },
  {
    path: 'manifests/tool-manifest.json',
    role: 'The tool manifest. Each entry carries its risk class, timeouts and both schemas (abridged here).',
    excerpts: [
      `      "name": "tickets.create",
      "risk": "internal_write",`,
    ],
  },
];

export interface RequestStep {
  title: string;
  text: string;
  excerpt: string;
}

/** The path of one POST /v1/tools/{name}/invoke call, from the route to the record. */
export const REQUEST_FLOW: RequestStep[] = [
  {
    title: 'Route receives the call',
    text: 'The route reads X-Agent-Id from the header and the arguments from the body, then calls the gateway. The gateway, not the route, decides what is allowed.',
    excerpt: `def invoke_tool(name: str, body: InvokeIn, request: Request, agent_id: str = Depends(get_agent_id)) -> InvokeOut:`,
  },
  {
    title: 'Allowlist and schema',
    text: 'The gateway returns TOOL_NOT_ALLOWED for a tool the agent may not use. Then it validates the arguments; a failure returns SCHEMA_INVALID and stops before any transport.',
    excerpt: `            Draft202012Validator(spec.input_schema).validate(arguments)`,
  },
  {
    title: 'Transport with a timeout',
    text: 'The transport call runs on a thread pool and must answer within timeout_ms. Only read-only tools get a second attempt.',
    excerpt: `                output = _POOL.submit(transport.call, spec, arguments).result(timeout=spec.timeout_ms / 1000)`,
  },
  {
    title: 'Output checks',
    text: 'The output is size-checked and then validated against output_schema. A failed check is reported as failed, never as succeeded.',
    excerpt: `        encoded = json.dumps(output, default=str).encode()`,
  },
  {
    title: 'One record, one status',
    text: 'The finally block writes exactly one call record. The route maps the outcome to HTTP 403, 422 or 502, or returns 200 with the output.',
    excerpt: `        finally:
            self._log(agent_id, result, arguments, trace_id)`,
  },
];
