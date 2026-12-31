import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { countOutcomes, OverviewPage } from './OverviewPage';
import { mockFetch } from '../../test/mockFetch';

const TOOLS: Record<string, string[]> = {
  'support-agent': ['knowledge.search', 'tickets.search', 'tickets.create'],
  'reporting-agent': ['tickets.search'],
};

function setup() {
  return mockFetch((req) => {
    if (req.path === '/health/ready') return [200, { status: 'ok', store: 'memory', tools_loaded: 3, log_sink: 'store' }];
    if (req.path === '/v1/calls') {
      return [200, [
        { agent_id: 'support-agent', tool: 'knowledge.search', version: '1.0.0', outcome: 'succeeded', error_code: null, duration_ms: 1, argument_keys: ['query'], trace_id: null, logged_at: '2026-12-31T00:00:00Z' },
        { agent_id: 'reporting-agent', tool: 'tickets.create', version: '1.0.0', outcome: 'denied', error_code: 'TOOL_NOT_ALLOWED', duration_ms: 1, argument_keys: ['title'], trace_id: null, logged_at: '2026-12-31T00:00:01Z' },
      ]];
    }
    if (req.path === '/v1/tools') {
      const names = TOOLS[req.agentId ?? ''] ?? [];
      return [200, names.map((name) => ({ name, version: '1.0.0', risk: 'read_only', description: `${name} synthetic description`, input_schema: {} }))];
    }
    return [404, { code: 'NOT_FOUND', message: 'no' }];
  });
}

describe('overview', () => {
  it('shows status cards from the health and call endpoints', async () => {
    setup();
    render(<MemoryRouter><OverviewPage /></MemoryRouter>);
    expect(await screen.findByText('ready')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(await screen.findByText('memory · store')).toBeInTheDocument();
    expect(await screen.findByText('2')).toBeInTheDocument();
  });

  it('lists only the tools on the chosen agent allowlist', async () => {
    const { calls } = setup();
    render(<MemoryRouter><OverviewPage /></MemoryRouter>);
    expect(await screen.findByText('tickets.create', { selector: 'code' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'reporting-agent' }));
    await waitFor(() => expect(screen.queryByText('tickets.create', { selector: 'code' })).toBeNull());
    expect(screen.getByText('tickets.search', { selector: 'code' })).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/v1/tools' && c.agentId === 'reporting-agent')).toBe(true);
  });

  it('shows the deny-by-default message for an agent with no allowlist', async () => {
    setup();
    render(<MemoryRouter><OverviewPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'unknown-agent' }));
    expect(await screen.findByText('No tools for this agent')).toBeInTheDocument();
  });

  it('counts outcomes', () => {
    const base = { agent_id: 'a', tool: null, version: null, error_code: null, duration_ms: 0, argument_keys: [], trace_id: null, logged_at: '' };
    expect(countOutcomes([{ ...base, outcome: 'succeeded' }, { ...base, outcome: 'failed' }, { ...base, outcome: 'failed' }])).toEqual({
      succeeded: 1, denied: 0, invalid: 0, failed: 2,
    });
  });
});
