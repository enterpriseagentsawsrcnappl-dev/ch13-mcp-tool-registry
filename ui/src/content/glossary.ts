export interface GlossaryTerm {
  term: string;
  definition: string;
  /** Where the term appears in the project (file and symbol). */
  where: string;
}

export const GLOSSARY: GlossaryTerm[] = [
  {
    term: 'Allowlist',
    definition: 'The list of tool names one agent may see and call. It is stored as an "allowlist" record per agent id.',
    where: 'app/seed.py (ALLOWLISTS); app/gateway.py (ToolGateway.allowed_tools)',
  },
  {
    term: 'Deny by default',
    definition: 'An agent with no allowlist record gets no tools. Unknown and not-allowed tool names get the same TOOL_NOT_ALLOWED answer, so the registry cannot be probed.',
    where: 'app/gateway.py (ToolGateway._run, allowed_tools returns [] when no record exists)',
  },
  {
    term: 'Tool manifest',
    definition: 'The JSON document that lists every tool with its server, transport, risk, owner, timeouts and both JSON Schemas. It is the only source of tool definitions.',
    where: 'manifests/tool-manifest.json; app/registry.py (parse_manifest, ToolRegistry)',
  },
  {
    term: 'Strict manifest',
    definition: 'Unknown fields fail validation at every level of the manifest, so a misspelled security field cannot be silently ignored.',
    where: 'app/registry.py (ToolSpec and Manifest use extra="forbid")',
  },
  {
    term: 'JSON Schema (input and output)',
    definition: 'A schema that describes the arguments a tool accepts (input_schema) and the output it must return (output_schema). Both must be valid draft 2020-12 object schemas.',
    where: 'app/registry.py (_check_schema); app/gateway.py (Draft202012Validator)',
  },
  {
    term: 'Schema-invalid input',
    definition: 'Arguments that fail input_schema. The call ends as outcome "invalid" with SCHEMA_INVALID, and no transport is called. The REST route answers HTTP 422.',
    where: 'app/gateway.py (ToolGateway._run); app/main.py (status_for in invoke_tool)',
  },
  {
    term: 'Transport',
    definition: 'How the gateway reaches a tool: in_process imports a Python function, stdio starts an MCP server as a subprocess, and http calls a streamable HTTP MCP endpoint.',
    where: 'app/gateway.py (Transport, InProcessTransport, StdioTransport, HttpTransport)',
  },
  {
    term: 'Risk class',
    definition: 'One of read_only, internal_write, external_write, destructive or financial. Only read_only tools may be retried and offered to the planner.',
    where: 'app/registry.py (Risk); app/agent.py (read_only filter)',
  },
  {
    term: 'Timeout (timeout_ms)',
    definition: 'The hard limit for one tool call, between 100 and 30000 ms. A call that exceeds it ends as failed with TOOL_TIMEOUT and is not retried.',
    where: 'app/registry.py (ToolSpec.timeout_ms); app/gateway.py (ToolGateway._run)',
  },
  {
    term: 'Retry (read-only only)',
    definition: 'A read-only call gets one retry after a transport or tool error. Writes are never retried, because a retry could create a second record.',
    where: 'app/gateway.py (MAX_ATTEMPTS_READ_ONLY)',
  },
  {
    term: 'Idempotency key',
    definition: 'A caller-supplied key that makes a write replay-safe. A second create with the same key returns the existing ticket with created set to false.',
    where: 'app/tools.py (tickets_create); app/mcp_server.py (tickets_create tool)',
  },
  {
    term: 'Call record',
    definition: 'One log entry per gateway call, written in a finally block for every outcome. It is stored with kind "call" and read by GET /v1/calls.',
    where: 'app/gateway.py (ToolGateway._log); app/store.py (Store kinds)',
  },
  {
    term: 'Argument names, not values',
    definition: 'The call record keeps the sorted argument names only. Argument values can hold personal data, so they are not written to the log.',
    where: 'app/gateway.py (ToolGateway._log, argument_keys)',
  },
  {
    term: 'Outcome and error code',
    definition: 'Every call ends as succeeded, denied, invalid or failed, with a code such as TOOL_NOT_ALLOWED, SCHEMA_INVALID, TOOL_TIMEOUT, TOOL_FAILED or TOOL_OUTPUT_INVALID.',
    where: 'app/gateway.py (CallResult, error codes in ToolGateway._run)',
  },
  {
    term: 'MCP (Model Context Protocol) server',
    definition: 'A process that exposes tools over MCP. This project runs a FastMCP server over stdio with the same three tools as the REST routes.',
    where: 'app/mcp_server.py (FastMCP "tool-registry")',
  },
  {
    term: 'Masking',
    definition: 'Email addresses and phone-like numbers are replaced with [email] and [phone] before a ticket title is stored.',
    where: 'app/tools.py (mask_sensitive, used by tickets_create)',
  },
  {
    term: 'Planner (ToolPlanner)',
    definition: 'The component that proposes which read-only tools fit a task. The offline planner is deterministic and never proposes tickets.create.',
    where: 'app/llm.py (ToolPlanner protocol, OfflineModel); app/agent.py (RegistryAgent.run)',
  },
  {
    term: 'Pinned manifest version (S3 VersionId)',
    definition: 'When the S3 settings are set, the manifest is read from one version of an S3 object, so a reviewer can name exactly which manifest ran.',
    where: 'app/registry.py (S3ManifestSource); app/config.py (manifest_s3_version_id)',
  },
  {
    term: 'X-Agent-Id header',
    definition: 'The calling agent identity, set by the platform. Routes that need it return 401 when it is missing. The request body never supplies it.',
    where: 'app/main.py (get_agent_id)',
  },
];
