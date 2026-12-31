export interface Criterion {
  id: string;
  criterion: string;
  status: 'Met offline' | 'Not run';
  evidence: string;
}

export const PURPOSE =
  'Give agents one governed way to discover and call tools through MCP servers, with schemas checked before any call reaches a tool. It is a shared platform component for Chapter 13 (Enterprise Tool Engineering and MCP Integration), not a domain project. All data is synthetic.';

export const PRD_PATH = 'PRDs/PRD-CH13-MCP-TOOL-REGISTRY.md (PRD ID PRD-CH13-MCP-TOOL-REGISTRY, outside this repository)';

export const IMPLEMENTED: string[] = [
  'Manifest loading with strict validation: unknown fields, missing or invalid schemas, and duplicate names are rejected.',
  'Per-agent allowlist: GET /v1/tools and GET /v1/tools/{name} show only the tools on the caller\'s allowlist.',
  'Input validation against each tool\'s input_schema before any transport is touched.',
  'Transports: in_process (default for the seeded tools), stdio (MCP client subprocess) and http (streamable HTTP client code).',
  'Timeouts, one retry for read-only tools, output size and output schema checks, and failures reported as failed.',
  'One call record per call (GET /v1/calls), with argument names only.',
  'A FastMCP server (app/mcp_server.py) exposing the same three tools, and a read-only planning loop (POST /v1/agent/runs).',
  'PostgreSQL record store (JSONB) and S3 and CloudWatch adapters, used only when their settings are present.',
];

/** Quoted from the README "Not exercised" list (kept in step with README.md). */
export const NOT_EXERCISED: string[] = [
  'The S3 manifest source. Tested only with a fake client (test_s3_manifest_source_requests_the_pinned_version).',
  'The CloudWatch Logs sink. Tested only with a fake client. The log stream must already exist, and CloudWatch metrics and traces are not implemented.',
  'The HTTP (streamable HTTP) transport. It needs a live MCP endpoint.',
  'The PostgreSQL store\'s queries: no unit test covers them. The compose check only confirmed that the API and database containers start and that /health/live returns 200. The Lambda or ECS hosting of FastMCP servers is not exercised.',
  'The AWS acceptance run in Week 3 of the PRD plan.',
  'Any production readiness claim. These are local results only.',
];

export const CRITERIA: Criterion[] = [
  {
    id: 'AC-1',
    criterion: 'A tool not on the agent\'s allowlist is never listed and never callable.',
    status: 'Met offline',
    evidence: 'test_tool_not_on_allowlist_is_never_listed, test_tool_not_on_allowlist_is_never_callable, test_describe_tool_not_on_allowlist_is_forbidden',
  },
  {
    id: 'AC-2',
    criterion: 'A schema-invalid input never reaches the server.',
    status: 'Met offline',
    evidence: 'test_schema_invalid_input_never_reaches_server (four cases)',
  },
  {
    id: 'AC-3',
    criterion: 'A manifest with an unknown field fails validation.',
    status: 'Met offline',
    evidence: 'test_manifest_with_unknown_top_level_field_fails_validation, test_manifest_with_unknown_tool_field_fails_validation',
  },
  {
    id: 'AC-4',
    criterion: 'Every call produces exactly one log record.',
    status: 'Met offline',
    evidence: 'test_every_outcome_writes_exactly_one_record, test_timeout_writes_exactly_one_record, test_successful_call_writes_exactly_one_record',
  },
  {
    id: 'AC-5',
    criterion: 'The acceptance tests run in the AWS account (PRD plan, Week 3).',
    status: 'Not run',
    evidence: 'Needs the AWS deployment; not part of this local build.',
  },
];
