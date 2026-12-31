import { useState } from 'react';
import { api } from '../../api/client';
import type { CallRecord, HealthReady, Outcome, ToolSummary } from '../../api/types';
import { ArchitectureFlow } from '../../components/ArchitectureFlow';
import { Icon } from '../../components/icons';
import { Card, EmptyState, ErrorBanner, PageHeader, Skeleton, StatusPill } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';

/** Synthetic agent ids from app/seed.py, plus one id that has no allowlist record. */
export const DEMO_AGENTS: { id: string; note: string }[] = [
  { id: 'support-agent', note: 'allowlist: knowledge.search, tickets.search, tickets.create' },
  { id: 'reporting-agent', note: 'allowlist: tickets.search only' },
  { id: 'unknown-agent', note: 'no allowlist record: deny by default, sees no tools' },
];

const OUTCOMES: Outcome[] = ['succeeded', 'denied', 'invalid', 'failed'];

export function countOutcomes(calls: CallRecord[]): Record<Outcome, number> {
  const counts: Record<Outcome, number> = { succeeded: 0, denied: 0, invalid: 0, failed: 0 };
  for (const c of calls) {
    if (c.outcome in counts) counts[c.outcome as Outcome] += 1;
  }
  return counts;
}

const TONE: Record<Outcome, string> = { succeeded: 'bar-good', denied: 'bar-bad', invalid: 'bar-warn', failed: 'bar-bad' };

export function OverviewPage() {
  const [agentId, setAgentId] = useState(DEMO_AGENTS[0].id);
  const health = useAsync(() => api<HealthReady>('/health/ready'), []);
  const calls = useAsync(() => api<CallRecord[]>('/v1/calls'), []);
  const tools = useAsync(() => api<ToolSummary[]>('/v1/tools', { agentId }), [agentId]);

  const callList = calls.data ?? [];
  const counts = countOutcomes(callList);
  const total = callList.length;
  const agent = DEMO_AGENTS.find((a) => a.id === agentId) ?? DEMO_AGENTS[0];

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="MCP Tool Registry and Gateway"
        subtitle="Agents discover and call tools only through one gateway. The gateway checks the allowlist, validates the arguments, calls the tool with a timeout and writes one record per call."
        actions={
          <a className="btn btn-primary" href="/docs" target="_blank" rel="noreferrer">
            <Icon name="external" size={16} /> Open Swagger UI
          </a>
        }
      />

      <div className="grid-4" style={{ marginBottom: 16 }}>
        <Card delay={0} className="kpi">
          <p className="kpi-label">API</p>
          <div className="kpi-value">
            {health.error !== null ? <StatusPill status="unavailable" label="unreachable" /> : health.data ? <StatusPill status="available" label="ready" /> : <Skeleton lines={1} />}
          </div>
          <p className="kpi-hint small muted">GET /health/ready</p>
        </Card>
        <Card delay={60} className="kpi">
          <p className="kpi-label">Tools loaded</p>
          <p className="kpi-value">{health.data?.tools_loaded ?? '-'}</p>
          <p className="kpi-hint small muted">from the manifest, validated at start</p>
        </Card>
        <Card delay={120} className="kpi">
          <p className="kpi-label">Call records</p>
          <p className="kpi-value">{calls.data ? total : '-'}</p>
          <p className="kpi-hint small muted">GET /v1/calls, one per call</p>
        </Card>
        <Card delay={180} className="kpi">
          <p className="kpi-label">Store and log sink</p>
          <p className="kpi-value small">{health.data ? `${health.data.store} · ${health.data.log_sink}` : '-'}</p>
          <p className="kpi-hint small muted">records and call log destination</p>
        </Card>
      </div>

      <Card title="How one call travels" delay={200}>
        <ArchitectureFlow />
        <p className="small muted" style={{ marginTop: 8 }}>
          Routes: <code>POST /v1/tools/{'{name}'}/invoke</code> (app/main.py) and the FastMCP server (app/mcp_server.py) both call the same functions in app/tools.py.
        </p>
      </Card>

      <div className="two-col" style={{ marginTop: 16 }}>
        <Card title="Tools for one agent" delay={240} aside={<span className="small muted">GET /v1/tools</span>}>
          <div className="chips" role="group" aria-label="Choose a calling agent" style={{ marginBottom: 12 }}>
            {DEMO_AGENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`filter-chip ${a.id === agentId ? 'filter-chip-active' : ''}`}
                aria-pressed={a.id === agentId}
                onClick={() => setAgentId(a.id)}
              >
                {a.id}
              </button>
            ))}
          </div>
          <p className="small muted">{agent.note}</p>
          {tools.loading && !tools.data && <Skeleton lines={2} />}
          {tools.error !== null && <ErrorBanner error={tools.error} onRetry={tools.reload} />}
          {tools.data && tools.data.length === 0 && (
            <EmptyState icon="shield" title="No tools for this agent" text="Deny by default: the agent sees nothing it is not allowed to use." />
          )}
          <div className="tool-grid" style={{ marginTop: 10 }}>
            {(tools.data ?? []).map((t) => (
              <article key={t.name} className="card tool-card" style={{ padding: 14 }}>
                <div className="row spread">
                  <strong><code>{t.name}</code></strong>
                  <StatusPill status={t.risk} />
                </div>
                <span className="version">v{t.version}</span>
                <p className="small">{t.description}</p>
              </article>
            ))}
          </div>
        </Card>

        <Card title="Outcomes so far" delay={280} aside={<span className="small muted">GET /v1/calls</span>}>
          {calls.error !== null && <ErrorBanner error={calls.error} onRetry={calls.reload} />}
          {calls.data && total === 0 && (
            <EmptyState icon="runs" title="No calls yet" text="Each call through the gateway adds one record." />
          )}
          {calls.data && total > 0 &&
            OUTCOMES.map((o) => {
              const pct = Math.round((counts[o] / total) * 100);
              return (
                <div className="bar-row" key={o}>
                  <div className="bar-label">
                    <span>{o}</span>
                    <span className="muted">{counts[o]}</span>
                  </div>
                  <div className="bar-track" role="presentation">
                    <div className={`bar-fill ${TONE[o]}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          {calls.loading && !calls.data && <Skeleton lines={3} />}
        </Card>
      </div>
    </>
  );
}
