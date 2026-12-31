// Same-origin API client. The browser calls /v1, /health and /openapi.json; Vite proxies them to FastAPI.
// No credentials are stored here: the platform sets the X-Agent-Id header in production.

export const AGENT_HEADER = 'X-Agent-Id';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface ApiOptions {
  agentId?: string;
  method?: 'GET' | 'POST';
  body?: unknown;
}

/** Calls the API and returns parsed JSON. Errors use the {code, message} envelope when the server sends one. */
export async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.agentId) headers[AGENT_HEADER] = opts.agentId;
  let body: string | undefined;
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(path, { method: opts.method ?? 'GET', headers, body });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const detail = (data as { detail?: unknown } | null)?.detail ?? data;
    const env = (detail && typeof detail === 'object' ? detail : {}) as { code?: unknown; message?: unknown };
    const code = typeof env.code === 'string' ? env.code : `HTTP_${res.status}`;
    const message = typeof env.message === 'string' ? env.message : `request failed with HTTP ${res.status}`;
    throw new ApiError(res.status, code, message);
  }
  return data as T;
}

export function formatApiError(err: unknown): string {
  if (err instanceof ApiError) return `${err.code}: ${err.message}`;
  if (err instanceof Error) return err.message;
  return 'Request failed';
}
