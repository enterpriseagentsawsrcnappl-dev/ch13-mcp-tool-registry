import { vi } from 'vitest';

export interface MockRequest {
  path: string;
  agentId: string | null;
  method: string;
}

/**
 * Replaces fetch with a router over fixed responses. `handler` returns [status, body] for a request.
 * Nothing leaves the test: the UI is exercised with no backend running.
 */
export function mockFetch(handler: (req: MockRequest) => [number, unknown]) {
  const calls: MockRequest[] = [];
  const fn = vi.fn(async (input: string, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const req: MockRequest = { path: input, agentId: headers['X-Agent-Id'] ?? null, method: init?.method ?? 'GET' };
    calls.push(req);
    const [status, body] = handler(req);
    return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) } as Response;
  });
  vi.stubGlobal('fetch', fn);
  return { calls, fn };
}
