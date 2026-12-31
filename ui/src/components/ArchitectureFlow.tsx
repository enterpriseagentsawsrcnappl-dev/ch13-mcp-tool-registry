// Animated SVG of one tool call through the gateway. Connectors use the CSS flow-line
// dash animation, which the reduced-motion rule in index.css turns off.

interface Node {
  id: string;
  x: number;
  y: number;
  label: string;
  sub: string;
  tone: 'client' | 'api' | 'runtime' | 'platform';
}

const NODES: Node[] = [
  { id: 'agent', x: 10, y: 92, label: 'Agent', sub: 'X-Agent-Id header', tone: 'client' },
  { id: 'allow', x: 215, y: 92, label: '1 Allowlist', sub: 'deny by default', tone: 'api' },
  { id: 'schema', x: 420, y: 92, label: '2 Schema', sub: 'JSON Schema check', tone: 'api' },
  { id: 'transport', x: 625, y: 92, label: '3 Transport', sub: 'timeout, read-only retry', tone: 'runtime' },
  { id: 'tool', x: 830, y: 92, label: 'Tool', sub: 'app/tools.py', tone: 'platform' },
  { id: 'record', x: 215, y: 226, label: '4 Call record', sub: 'argument names only', tone: 'platform' },
  { id: 'mcp', x: 830, y: 226, label: 'MCP server', sub: 'app/mcp_server.py', tone: 'client' },
];

const W = 176;
const H = 64;

function center(n: Node, side: 'left' | 'right' | 'top' | 'bottom') {
  if (side === 'left') return { x: n.x, y: n.y + H / 2 };
  if (side === 'right') return { x: n.x + W, y: n.y + H / 2 };
  if (side === 'top') return { x: n.x + W / 2, y: n.y };
  return { x: n.x + W / 2, y: n.y + H };
}

const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));

const CONNECTORS: { from: [string, 'left' | 'right' | 'top' | 'bottom']; to: [string, 'left' | 'right' | 'top' | 'bottom']; dashed?: boolean }[] = [
  { from: ['agent', 'right'], to: ['allow', 'left'] },
  { from: ['allow', 'right'], to: ['schema', 'left'] },
  { from: ['schema', 'right'], to: ['transport', 'left'] },
  { from: ['transport', 'right'], to: ['tool', 'left'] },
  { from: ['allow', 'bottom'], to: ['record', 'top'], dashed: true },
  { from: ['mcp', 'top'], to: ['tool', 'bottom'], dashed: true },
];

export function ArchitectureFlow() {
  return (
    <figure className="arch" aria-label="Tool call path through the gateway">
      <svg className="arch-svg" viewBox="0 0 1010 310" role="img" aria-labelledby="flow-title flow-desc">
        <title id="flow-title">Tool call path</title>
        <desc id="flow-desc">
          An agent sends a call with its X-Agent-Id. The gateway checks the allowlist, validates the schema, calls the
          transport with a timeout, and writes one call record. The MCP server exposes the same tool functions.
        </desc>
        {CONNECTORS.map((c) => {
          const a = center(byId[c.from[0]], c.from[1]);
          const b = center(byId[c.to[0]], c.to[1]);
          return (
            <line
              key={`${c.from[0]}-${c.to[0]}`}
              className="flow-line"
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="var(--accent)"
              strokeDasharray={c.dashed ? '4 6' : '8 8'}
            />
          );
        })}
        {NODES.map((n, i) => (
          <g key={n.id} className={`arch-node node-${n.tone}`} style={{ animationDelay: `${i * 80}ms` }}>
            <rect x={n.x} y={n.y} width={W} height={H} rx={12} />
            <text className="node-label" x={n.x + W / 2} y={n.y + 26} textAnchor="middle">{n.label}</text>
            <text className="node-sub" x={n.x + W / 2} y={n.y + 46} textAnchor="middle">{n.sub}</text>
          </g>
        ))}
        <text className="band-text" x={10} y={300}>Solid path: every call. Dashed: the call record and the MCP entry point.</text>
      </svg>
    </figure>
  );
}
