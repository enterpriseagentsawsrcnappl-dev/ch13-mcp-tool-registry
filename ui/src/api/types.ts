// Types for the ch13 API responses (see app/main.py). Type-only module.

export interface HealthLive {
  status: string;
}

export interface HealthReady {
  status: string;
  store: string;
  tools_loaded: number;
  log_sink: string;
}

export interface ToolSummary {
  name: string;
  version: string;
  risk: string;
  description: string;
  input_schema: Record<string, unknown>;
}

export type Outcome = 'succeeded' | 'denied' | 'invalid' | 'failed';

export interface CallRecord {
  agent_id: string;
  tool: string | null;
  version: string | null;
  outcome: Outcome | string;
  error_code: string | null;
  duration_ms: number;
  argument_keys: string[];
  trace_id: string | null;
  logged_at: string;
}

export interface OpenApiSchema {
  $ref?: string;
  type?: string;
  items?: OpenApiSchema;
}

export interface OpenApiMediaType {
  schema?: OpenApiSchema;
}

export interface OpenApiOperation {
  tags?: string[];
  summary?: string;
  description?: string;
  operationId?: string;
  parameters?: { name: string; in: string; required?: boolean; description?: string }[];
  requestBody?: { required?: boolean; content?: Record<string, OpenApiMediaType> };
  responses: Record<string, { description?: string; content?: Record<string, OpenApiMediaType> }>;
}

export interface OpenApiDocument {
  openapi: string;
  info: { title: string; version: string; description?: string };
  tags?: { name: string; description?: string }[];
  paths: Record<string, Partial<Record<'get' | 'post' | 'put' | 'patch' | 'delete', OpenApiOperation>>>;
  components?: { schemas?: Record<string, unknown> };
}
