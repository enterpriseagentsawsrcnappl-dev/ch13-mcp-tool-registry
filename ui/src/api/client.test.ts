import { describe, expect, it } from 'vitest';
import { api, ApiError, formatApiError } from './client';
import { mockFetch } from '../test/mockFetch';

describe('api client', () => {
  it('sends X-Agent-Id only when an agent is given', async () => {
    const { calls } = mockFetch(() => [200, []]);
    await api('/v1/tools', { agentId: 'support-agent' });
    await api('/health/live');
    expect(calls[0].agentId).toBe('support-agent');
    expect(calls[1].agentId).toBeNull();
  });

  it('turns the {code, message} error envelope into ApiError', async () => {
    mockFetch(() => [403, { code: 'TOOL_NOT_ALLOWED', message: "tool is not on this agent's allowlist" }]);
    const err = await api('/v1/tools/tickets.create').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('TOOL_NOT_ALLOWED');
    expect((err as ApiError).status).toBe(403);
    expect(formatApiError(err)).toContain('TOOL_NOT_ALLOWED');
  });

  it('falls back to an HTTP code when the body is not an envelope', async () => {
    mockFetch(() => [500, 'boom']);
    const err = (await api('/x').catch((e: unknown) => e)) as ApiError;
    expect(err.code).toBe('HTTP_500');
  });

  it('formats unknown errors', () => {
    expect(formatApiError(new Error('network down'))).toBe('network down');
    expect(formatApiError('x')).toBe('Request failed');
  });
});
