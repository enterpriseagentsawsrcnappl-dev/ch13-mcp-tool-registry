import { useState } from 'react';
import { CODE_FILES, REQUEST_FLOW } from '../../content/codeExplainer';
import { ArchitectureFlow } from '../../components/ArchitectureFlow';
import { Card, PageHeader, TabBar } from '../../components/ui';

type TabId = 'layout' | 'flow' | 'tests';

const TABS: { id: TabId; label: string }[] = [
  { id: 'layout', label: 'File by file' },
  { id: 'flow', label: 'Request flow' },
  { id: 'tests', label: 'Tests' },
];

const TEST_FILES: { path: string; covers: string }[] = [
  { path: 'tests/unit/conftest.py', covers: 'Shared fixtures: the manifest, a MemoryStore, and the gateway and agent built from them.' },
  { path: 'tests/unit/test_registry.py', covers: 'Manifest contract: unknown fields rejected, missing or invalid schemas rejected, duplicates rejected.' },
  { path: 'tests/unit/test_gateway.py', covers: 'Allowlist, schema validation before the transport, timeouts, one retry for reads, output checks and exactly one record per call.' },
  { path: 'tests/unit/test_transports.py', covers: 'stdio transport against a real subprocess; S3 and CloudWatch adapters with fake clients.' },
  { path: 'tests/unit/test_tools.py', covers: 'Masking, keyword search, ticket search and the idempotent create.' },
  { path: 'tests/unit/test_agent.py', covers: 'The planning loop: only allowlisted read-only tools run, and a write is never planned from text.' },
  { path: 'tests/unit/test_api.py', covers: 'REST status codes and the error envelope, the X-Agent-Id rule, manifest validation, and that every route is in the OpenAPI document.' },
  { path: 'tests/unit/test_mcp.py', covers: 'The FastMCP server lists the manifest tools and one tool call uses the bound store.' },
];

export function CodeExplainerPage() {
  const [tab, setTab] = useState<TabId>('layout');

  return (
    <>
      <PageHeader
        eyebrow="Knowledge Base"
        title="Code explainer"
        subtitle="How the code is laid out, what each file does, and the path of one call. The excerpts are copied from the files in this repository."
      />
      <TabBar label="Code explainer sections" tabs={TABS} active={tab} onChange={setTab} />

      {tab === 'layout' && (
        <div className="stack">
          <Card title="Layout" delay={0}>
            <pre className="code-block">{`app/
  config.py      settings (TOOLREG_ prefix)
  registry.py    manifest contract, registry, S3 source
  gateway.py     allowlist, validation, transports, retries, call record
  tools.py       domain tools (the only side effects)
  agent.py       read-only planning loop
  llm.py         OfflineModel (deterministic planner)
  store.py       memory and PostgreSQL stores, CloudWatch sink
  mcp_server.py  FastMCP server, same tools
  seed.py        synthetic documents, tickets, allowlists
  main.py        FastAPI app
manifests/       tool-manifest.json
tests/unit/      offline tests
ui/              this React app (Vite, Vitest)`}</pre>
          </Card>
          {CODE_FILES.map((f, i) => (
            <Card key={f.path} title={<code>{f.path}</code>} delay={Math.min(60 + i * 40, 500)}>
              <p className="small">{f.role}</p>
              {f.excerpts.map((ex, j) => (
                <pre key={j} className="code-block" style={{ marginTop: 8 }}>{ex}</pre>
              ))}
            </Card>
          ))}
        </div>
      )}

      {tab === 'flow' && (
        <div className="stack">
          <Card title="One call, end to end" delay={0}>
            <ArchitectureFlow />
          </Card>
          {REQUEST_FLOW.map((s, i) => (
            <Card key={s.title} delay={Math.min(i * 60, 400)} title={`${i + 1}. ${s.title}`}>
              <p className="small">{s.text}</p>
              <pre className="code-block" style={{ marginTop: 8 }}>{s.excerpt}</pre>
            </Card>
          ))}
        </div>
      )}

      {tab === 'tests' && (
        <Card title="Offline tests (pytest)" delay={0} aside={<span className="small muted">no network, no AWS credentials, no Docker</span>}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">File</th>
                  <th scope="col">What it covers</th>
                </tr>
              </thead>
              <tbody>
                {TEST_FILES.map((t) => (
                  <tr key={t.path}>
                    <td><code>{t.path}</code></td>
                    <td className="small">{t.covers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
