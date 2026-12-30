# Request flow: one tool call through the gateway

A call to `POST /v1/tools/{name}/invoke` passes the same checks, in the same order, as an agent's call made inside the loop. Each path ends with exactly one call record. The record holds the agent, tool, outcome and duration, and the argument names only, never the argument values.

```mermaid
sequenceDiagram
  participant C as Agent client
  participant API as app/main.py
  participant G as app/gateway.py ToolGateway
  participant R as app/registry.py
  participant T as Transport
  participant S as Store and log sinks
  C->>API: POST /v1/tools/tickets.create/invoke, X-Agent-Id
  API->>G: invoke(agent, tool, arguments)
  G->>S: read allowlist for agent
  alt tool not on allowlist or unknown
    G-->>API: denied, TOOL_NOT_ALLOWED
  else on allowlist
    G->>R: get ToolSpec
    G->>G: validate arguments against input_schema
    alt schema invalid
      G-->>API: invalid, SCHEMA_INVALID (server never called)
    else valid
      G->>T: call(spec, arguments) with timeout_ms
      alt timeout or error
        G-->>API: failed, TOOL_TIMEOUT or TOOL_FAILED
      else answered
        G->>G: check max_output_bytes and output_schema
        G-->>API: succeeded or failed, TOOL_OUTPUT_INVALID
      end
    end
  end
  G->>S: put one call record, then emit to sinks
  API-->>C: 200 output, or 403, 422, 502 with {code, message}
```

## Notes

- Read-only tools get one retry after a transport error. A timeout is never retried, and a write is never retried. Writes carry an `idempotency_key`, so a repeat returns the same ticket.
- The timeout is enforced by the gateway while it waits on the worker thread. A stdio or HTTP transport also applies the same bound inside its own event loop.
- A failed check is always reported as `failed`. The API maps it to 502 and never returns it as success.

```mermaid
stateDiagram-v2
  [*] --> Requested
  Requested --> Denied: not on allowlist
  Requested --> Invalid: schema fails
  Requested --> Calling: schema passes
  Calling --> Failed: timeout or error or bad output
  Calling --> Succeeded: output passes checks
  Denied --> Logged
  Invalid --> Logged
  Failed --> Logged
  Succeeded --> Logged
  Logged --> [*]
```
