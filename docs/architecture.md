# Architecture: MCP tool registry and gateway

The registry loads a tool manifest and checks it against a strict contract. The gateway is the only path from an agent to a tool. It applies the allowlist, the input schema, the timeout, and the output checks, then writes one call record. The REST routes in `app/main.py` and the MCP server in `app/mcp_server.py` both call the same functions in `app/tools.py`. The AWS parts (S3 manifest, CloudWatch Logs, Lambda or ECS hosting) sit behind small adapters and run only when their settings are present.

```mermaid
flowchart LR
  Owner["Tool owner"] -->|publishes| S3["S3 versioned manifest (adapter)"]
  Owner -->|validates| Validate["POST /v1/manifest/validate"]
  S3 --> Registry["app/registry.py ToolRegistry"]
  File["manifests/tool-manifest.json"] --> Registry
  Agent["Agent, sends X-Agent-Id"] --> API["app/main.py FastAPI routes"]
  API --> Gateway["app/gateway.py ToolGateway"]
  Agent2["Agent via MCP client"] --> MCP["app/mcp_server.py FastMCP"]
  MCP --> Tools["app/tools.py domain tools"]
  Gateway --> Registry
  Gateway --> Allow["allowlist in Store"]
  Gateway --> Transports["Transports: in_process, stdio, http"]
  Transports --> Tools
  Gateway --> Store["app/store.py Store (call records)"]
  Gateway --> CW["CloudWatchSink (adapter)"]
```

The diagram shows the parts. It does not show the call order, which is in `docs/request-flow.md`.

```mermaid
flowchart TB
  subgraph Local["Local development and tests"]
    Mem["MemoryStore"]
    Inproc["InProcessTransport"]
    Stdio["StdioTransport, local subprocess"]
  end
  subgraph Compose["docker compose"]
    PG["PostgreSQL 16 with pgvector, port 25013"]
    API2["API container, port 19013"]
  end
  subgraph AWS["AWS, not exercised in this project"]
    S3x["S3, versioned manifest"]
    CWx["CloudWatch Logs and metrics"]
    Host["Lambda or ECS hosts FastMCP servers"]
  end
  API2 --> PG
  API2 -.-> S3x
  API2 -.-> CWx
  Host -.-> Stdio
```

## Components

- `app/registry.py`: manifest models with `extra="forbid"` at every level, JSON Schema checks for `input_schema` and `output_schema`, and the S3 source.
- `app/gateway.py`: allowlist, argument validation, transports, retries for read-only tools, output checks, and the single call record.
- `app/tools.py`: the domain tools. They are the only place with side effects, and they mask personal data before storage.
- `app/agent.py`: a plain loop. It plans only read-only tools, because writes are explicit calls.
- `app/llm.py`: `OfflineModel`, deterministic. It is the only provider in this project.
- `app/store.py`: memory and PostgreSQL record stores, and the CloudWatch log sink adapter.
