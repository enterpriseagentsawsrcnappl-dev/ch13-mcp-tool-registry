import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from './App';
import { mockFetch } from './test/mockFetch';
import fixture from './test/fixtures/openapi.json';
import { NAV_GROUPS } from './components/AppShell';

/** Fixed answers for every endpoint the pages call. Synthetic values only. */
function backend() {
  return mockFetch((req) => {
    if (req.path === '/health/ready') return [200, { status: 'ok', store: 'memory', tools_loaded: 3, log_sink: 'store' }];
    if (req.path === '/v1/calls') return [200, []];
    if (req.path === '/openapi.json') return [200, fixture];
    if (req.path === '/v1/tools') {
      const tools = req.agentId === 'reporting-agent' ? ['tickets.search'] : req.agentId === 'support-agent' ? ['knowledge.search', 'tickets.search', 'tickets.create'] : [];
      return [200, tools.map((name) => ({ name, version: '1.0.0', risk: name === 'tickets.create' ? 'internal_write' : 'read_only', description: `${name} description text`, input_schema: {} }))];
    }
    return [404, { code: 'NOT_FOUND', message: 'no' }];
  });
}

function renderAt(route: string) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  );
}

describe('routing: every menu item renders its page', () => {
  const cases: [string, string][] = [
    ['/', 'MCP Tool Registry and Gateway'],
    ['/api', 'API reference'],
    ['/knowledge/glossary', 'Term glossary'],
    ['/knowledge/about', 'About this project'],
    ['/knowledge/tools', 'Tools & frameworks'],
    ['/knowledge/code', 'Code explainer'],
    ['/learn', 'Learn'],
  ];

  for (const [route, title] of cases) {
    it(`renders ${route}`, async () => {
      backend();
      renderAt(route);
      expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    });
  }

  it('shows a not-found page for an unknown route', () => {
    backend();
    renderAt('/nope');
    expect(screen.getByText('Page not found')).toBeInTheDocument();
  });
});

describe('left menu', () => {
  it('lists the Knowledge Base items in the required order', () => {
    const kb = NAV_GROUPS.find((g) => g.id === 'knowledge')!;
    expect(kb.items.map((i) => i.label)).toEqual(['Term glossary', 'About this Project', 'Tools & Frameworks', 'Code explainer']);
  });

  it('puts Check My Understanding at the bottom of the menu', () => {
    backend();
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    const labels = within(nav).getAllByRole('link').map((a) => a.textContent);
    expect(labels[0]).toBe('Overview');
    expect(labels.at(-1)).toBe('Code explainer');
    const footer = document.querySelector('.nav-footer')!;
    expect(footer.textContent).toContain('Check My Understanding');
    expect(footer.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });
});
