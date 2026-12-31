export interface ToolFramework {
  name: string;
  version: string;
  role: string;
  where: string;
}

/** Every tool, library and framework the project uses, with the version pinned or declared. */
export const TOOLS_FRAMEWORKS: ToolFramework[] = [
  { name: 'Python', version: '3.12 (python:3.12-slim)', role: 'Runtime for the API, registry, gateway and MCP server', where: 'Dockerfile; pyproject.toml (requires-python >=3.12)' },
  { name: 'FastAPI', version: '0.169.0', role: 'REST routes, Swagger UI at /docs and OpenAPI at /openapi.json', where: 'app/main.py' },
  { name: 'Uvicorn', version: '0.38.0', role: 'ASGI server that runs the FastAPI app', where: 'Dockerfile (CMD); pyproject.toml' },
  { name: 'Pydantic', version: '2.14.4', role: 'Manifest models (extra="forbid") and API request and response models', where: 'app/registry.py; app/main.py' },
  { name: 'pydantic-settings', version: '2.10.1', role: 'Settings read from TOOLREG_ environment variables', where: 'app/config.py' },
  { name: 'jsonschema', version: '4.26.0', role: 'Draft 2020-12 validation of call arguments and tool output', where: 'app/gateway.py; app/registry.py' },
  { name: 'MCP Python SDK (FastMCP)', version: '1.30.0', role: 'MCP server over stdio, and MCP client sessions for the stdio and http transports', where: 'app/mcp_server.py; app/gateway.py' },
  { name: 'psycopg (binary)', version: '3.3.11', role: 'PostgreSQL driver for the JSONB record store', where: 'app/store.py (PostgresStore)' },
  { name: 'boto3', version: '1.40.0', role: 'AWS adapters: S3 manifest source and CloudWatch Logs sink, used only when configured', where: 'app/registry.py (S3ManifestSource); app/store.py (CloudWatchSink)' },
  { name: 'PostgreSQL 16 with pgvector image', version: 'pgvector/pgvector:pg16', role: 'Record store for the compose stack. The project creates JSONB tables; it creates no vector columns.', where: 'docker-compose.yml (postgres service)' },
  { name: 'Docker Compose', version: 'Compose specification (no version key)', role: 'Starts the API, the database and this UI', where: 'docker-compose.yml' },
  { name: 'setuptools', version: '>=69', role: 'Build backend that installs the app package', where: 'pyproject.toml' },
  { name: 'pytest, httpx, pytest-cov', version: '8.4.1, 0.29.0, 6.2.1', role: 'Offline unit tests, the TestClient transport and line coverage', where: 'pyproject.toml (test extra); tests/unit/' },
  { name: 'Node.js', version: '22 (node:22-alpine)', role: 'Builds and serves the UI', where: 'ui/Dockerfile' },
  { name: 'React', version: '18.3.1', role: 'UI components and pages', where: 'ui/src/' },
  { name: 'React Router', version: '^7.18.8', role: 'Left-menu routes', where: 'ui/src/App.tsx; ui/src/components/AppShell.tsx' },
  { name: 'Vite', version: '^7.3.8', role: 'Dev server, production build and the proxy from /v1, /health, /openapi.json and /docs to the API', where: 'ui/vite.config.ts' },
  { name: 'TypeScript', version: '^5.6.3', role: 'Type checking for the UI (npm run typecheck)', where: 'ui/tsconfig.json' },
  { name: 'Vitest, Testing Library, jsdom', version: '^3.2.7, ^16.1.0, ^31.3.0', role: 'Offline UI tests; no backend is needed', where: 'ui/src/**/*.test.tsx' },
  { name: 'Inline SVG and CSS', version: 'no icon library, no CDN', role: 'Icons, the animated flow diagram and the status cards', where: 'ui/src/components/icons.tsx; ui/src/components/ArchitectureFlow.tsx; ui/src/styles/index.css' },
];
