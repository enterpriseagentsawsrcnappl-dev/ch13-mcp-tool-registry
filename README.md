# ch13: MCP tool registry and gateway

A platform component for Chapter 13 (Enterprise Tool Engineering and MCP Integration). It gives agents one governed way to discover and call tools. Tools are listed in a manifest, each agent sees only the tools on its allowlist, every input is checked against the tool's JSON Schema before the call, and every call writes one record. All data is synthetic.

PRD: [PRD-CH13-MCP-TOOL-REGISTRY](../../../PRDs/PRD-CH13-MCP-TOOL-REGISTRY.md)

Architecture and request flow with Mermaid diagrams: [architecture](docs/architecture.md), [request flow](docs/request-flow.md).

```mermaid
flowchart LR
  Agent["Agent, X-Agent-Id"] --> API["app/main.py REST"]
  MCPc["MCP client"] --> MCP["app/mcp_server.py FastMCP"]
  API --> GW["app/gateway.py allowlist, schema, timeout, log"]
  GW --> REG["app/registry.py manifest contract"]
  GW --> TR["Transports: in_process, stdio, http"]
  TR --> TOOLS["app/tools.py domain tools"]
  MCP --> TOOLS
  GW --> ST["app/store.py call records"]
```

## Run the unit tests (no Docker, no cloud credentials)

```bash
python -m venv .venv && . .venv/bin/activate
pip install -e ".[test]"
python -m pytest -q tests/unit --cov=app --cov-report=term
```

Measured in this project: **65 tests, all passing, 92% line coverage of `app/`** (target 85%). The UI tests are listed in the UI section. Coverage includes every module under `app/`; the uncovered lines are mostly the PostgreSQL store, the HTTP transport, and a few error branches.

## Run the stack (docker compose)

```bash
docker compose up --build
open http://localhost:18013             # React UI
open http://localhost:19013/docs        # Swagger UI
curl -s http://localhost:19013/health/ready
curl -s -H "X-Agent-Id: support-agent" http://localhost:19013/v1/tools
```

Ports: UI `18013`, API `19013`, PostgreSQL (pgvector) `25013`. The demo database password is local only. The `ui` service waits for the `api` service and proxies `/v1`, `/health`, `/openapi.json` and `/docs` to it.

Status: the stack was started with `docker compose up --build` on 31 Dec 2026. `/health/live` returned HTTP 200 and the UI served its pages (see Screenshots).

## UI

The UI is a Vite + React 18 + TypeScript app in `ui/`, on the same shell as the chapter 30 UI (its build setup, layout and styling). It shows the project's own routes and content only. Left menu, in this order:

| Menu item | What it shows |
|---|---|
| Overview | Status cards, an animated diagram of one call through the gateway, the tools for a chosen agent, and outcome counts from the call log |
| API reference | Every operation in `/openapi.json`, grouped by tag, with request and response models; links to Swagger UI at `/docs` |
| Knowledge Base: Term glossary | Project terms, each with its definition and where it appears in the code |
| Knowledge Base: About this Project | Purpose, the PRD, what is implemented, the README's "not exercised" list, and the PRD acceptance criteria with a status each |
| Knowledge Base: Tools & Frameworks | Each library and framework with its version and role |
| Knowledge Base: Code explainer | The layout file by file, the request flow and the test files, with excerpts copied from the code |
| Check My Understanding (bottom of the menu) | 9 multiple-choice questions, each with four options, one correct answer and an explanation |

Run the UI without Docker:

```bash
cd ui
npm ci
API_PROXY_TARGET=http://localhost:19013 npm run dev    # http://localhost:18013, needs the API running
npm test                                               # Vitest, offline, no backend needed
npm run build                                          # typecheck and production build
```

Measured: **43 UI tests, all passing**, `npm run build` passes, and the UI container answered HTTP 200 on `http://localhost:18013/`.

## Endpoints

All routes except health, the manifest check and the call log need the `X-Agent-Id` header, which the platform sets. Errors use `{"code", "message"}`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health/live`, `/health/ready` | Probes |
| GET | `/v1/tools` | Tools on the calling agent's allowlist only |
| GET | `/v1/tools/{name}` | One tool; 403 if not allowlisted |
| POST | `/v1/tools/{name}/invoke` | Call a tool through the gateway |
| POST | `/v1/agent/runs` | Read-only planning loop limited to the allowlist |
| POST | `/v1/manifest/validate` | Check a manifest before publishing it |
| GET | `/v1/calls?agent_id=` | Call log for security reviewers |

Swagger UI is at `/docs`, and the OpenAPI document is at `/openapi.json`. Every route has a summary, tags and typed models.

## MCP tools

The FastMCP server (`python -m app.mcp_server`, stdio) exposes the same three tools as the manifest: `knowledge.search`, `tickets.search` and `tickets.create`. Writes are explicit MCP calls, as they are over REST.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `TOOLREG_DATABASE_URL` | unset (in memory) | PostgreSQL DSN for the record store |
| `TOOLREG_MANIFEST_PATH` | `manifests/tool-manifest.json` | Local manifest file |
| `TOOLREG_MANIFEST_S3_BUCKET`, `_KEY`, `_VERSION_ID` | unset | Read a pinned version from S3 instead |
| `TOOLREG_LOG_SINK` | `store` | `cloudwatch` also emits each call record to CloudWatch Logs |

## Design decisions

- **Deny by default.** An agent not in the allowlist store has no tools. Unknown and not-allowed names get the same `TOOL_NOT_ALLOWED` answer, so the registry cannot be probed.
- **Validate before calling.** Arguments are checked against `input_schema` first. A schema-invalid call never reaches the transport.
- **Manifest is strict.** Unknown fields fail at every level, and a missing or malformed schema stops the tool from being loaded.
- **One record per call.** A `finally` block writes the record for every outcome. It holds argument names, not values, so personal data in arguments is not logged.
- **Failures are failures.** Timeouts, transport errors, oversized output and output that fails its schema are reported as `failed` with a code, and never as success.
- **Reliability.** Read-only tools get one retry. Writes are never retried, and they carry an `idempotency_key`.
- **Writes stay explicit.** The planner in `app/llm.py` and `app/agent.py` only considers read-only tools.

## Test coverage of the PRD

Acceptance criteria (section 8) and their tests, in `tests/unit/`:

- A tool not on the allowlist is never listed and never callable: `test_tool_not_on_allowlist_is_never_listed`, `test_tool_not_on_allowlist_is_never_callable`, `test_describe_tool_not_on_allowlist_is_forbidden`.
- A schema-invalid input never reaches the server: `test_schema_invalid_input_never_reaches_server` (four cases), `test_invalid_idempotency_key_length_is_rejected_before_the_server`.
- A manifest with an unknown field fails validation: `test_manifest_with_unknown_top_level_field_fails_validation`, `test_manifest_with_unknown_tool_field_fails_validation`.
- Every call produces exactly one log record: `test_every_outcome_writes_exactly_one_record`, `test_timeout_writes_exactly_one_record`, `test_successful_call_writes_exactly_one_record`.

Other functional requirements: FR1 (missing schemas, invalid JSON Schema, duplicates); FR2 (agent listing); FR3 (validation); FR4 (stdio transport, `test_stdio_transport_calls_the_mcp_server_as_a_subprocess`, plus the timeout test); FR5 (log content, `test_log_record_holds_argument_names_not_values`).

**Not exercised** (needs AWS or a live server; not run in this build):

- The S3 manifest source. Tested only with a fake client (`test_s3_manifest_source_requests_the_pinned_version`).
- The CloudWatch Logs sink. Tested only with a fake client. The log stream must already exist, and CloudWatch metrics and traces are not implemented.
- The HTTP (streamable HTTP) transport. It needs a live MCP endpoint.
- The PostgreSQL store's queries: no unit test covers them. The compose check only confirmed that the API and database containers start and that `/health/live` returns 200. The Lambda or ECS hosting of FastMCP servers is not exercised.
- The AWS acceptance run in Week 3 of the PRD plan.
- Any production readiness claim. These are local results only.

## Check My Understanding

1. **Why does the gateway check the allowlist before validating arguments?**
   Validating arguments for a tool the agent may not use would reveal the tool's schema. Denying first means the agent learns nothing about tools it cannot call. The unknown and not-allowed cases return the same answer for the same reason.

2. **What exactly happens when the input is schema-invalid?**
   `ToolGateway._run` returns `invalid` with `SCHEMA_INVALID` before it looks up a transport. The test `test_schema_invalid_input_never_reaches_server` checks that the transport's call list stays empty.

3. **Why does the manifest reject unknown fields instead of ignoring them?**
   A misspelled security field such as `requires_approval` would be silently ignored if unknown fields were allowed, and the tool would run without its control. Rejecting them makes the typo visible when the owner publishes.

4. **Why is a read-only tool retried but a write tool is not?**
   Retrying a read is safe. Retrying a write can create two tickets or two charges. Writes must instead be idempotent: `tickets.create` returns the existing ticket when the same `idempotency_key` comes back.

5. **How does a timeout differ from a failure in the record?**
   Both are `failed`, but a timeout carries `TOOL_TIMEOUT` and is never retried. The client sees the code, so a slow tool and a broken tool can be told apart on the dashboard.

6. **Why does the log record store argument names and not values?**
   Argument values can hold personal data, and logs are kept longer and read by more people than the data itself. The names still show what was asked, which is what a security reviewer needs.

7. **Why does the planner in `app/agent.py` never propose `tickets.create`?**
   A write from model text would have no human decision behind it. Writes run only from an explicit REST or MCP call, which follows the chapter-project conventions in `../CONVENTIONS.md`.

8. **What would change if the manifest came from S3 instead of the file?**
   Only the source changes. `S3ManifestSource` reads a pinned `VersionId`, and the same strict parser runs on it. The gateway and the tests do not change.

## Layout

```
app/config.py        settings (TOOLREG_ prefix)
app/registry.py      manifest contract, registry, S3 source
app/gateway.py       allowlist, validation, transports, retries, call record
app/tools.py         domain tools (the only side effects)
app/agent.py         read-only planning loop
app/llm.py           OfflineModel (deterministic)
app/store.py         memory and PostgreSQL stores, CloudWatch sink
app/mcp_server.py    FastMCP server, same tools
app/seed.py          synthetic documents, tickets, allowlists
app/main.py          FastAPI app
manifests/           tool-manifest.json
tests/unit/          65 offline tests
ui/                  React UI (Vite, Vitest): menus, API reference, knowledge base, quiz
docs/                architecture, request flow, screenshots
```

`registry.py` and `gateway.py` are separate from the convention's single-file list because the registry contract and the gateway are the subject of this chapter. They would otherwise crowd `tools.py` and `main.py`.

## Screenshots

**Compose verification (31 Dec 2026):** `docker compose up --build` started the API and PostgreSQL containers, and `GET http://localhost:19013/health/live` returned HTTP 200. Statements elsewhere in this README that say the stack was not run describe the original build pass; this check ran afterwards.

![Swagger UI](docs/screenshots/swagger.png)

Swagger UI (`/docs`), captured from the running docker compose stack.

**UI screenshots (31 Dec 2026):** captured with headless Chrome from the running compose stack. The overview shows seven calls made through the API for this check: four succeeded, one schema-invalid, and two denied.

![Overview: status cards, call path diagram, tools for one agent, outcomes](docs/screenshots/ui-overview.png)

![API reference: every operation from openapi.json](docs/screenshots/ui-api-reference.png)

![Knowledge Base: term glossary](docs/screenshots/ui-glossary.png)

![Knowledge Base: About this Project, with the not-exercised list and acceptance criteria](docs/screenshots/ui-knowledge-about.png)

![Check My Understanding: quiz](docs/screenshots/ui-check-my-understanding.png)
