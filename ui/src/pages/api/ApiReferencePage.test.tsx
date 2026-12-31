import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ApiReferencePage } from './ApiReferencePage';
import { mockFetch } from '../../test/mockFetch';
import fixture from '../../test/fixtures/openapi.json';

describe('API reference', () => {
  it('renders every operation of the real openapi.json shape', async () => {
    mockFetch((req) => (req.path === '/openapi.json' ? [200, fixture] : [404, {}]));
    render(<MemoryRouter><ApiReferencePage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText(/8 operations/)).toBeInTheDocument());

    const paths = fixture.paths as Record<string, Record<string, { summary?: string }>>;
    for (const [path, methods] of Object.entries(paths)) {
      for (const [method, op] of Object.entries(methods)) {
        const card = screen.getByText(path, { selector: 'code' }).closest('article')!;
        expect(within(card).getByText(method.toUpperCase())).toBeInTheDocument();
        if (op.summary) expect(within(card).getByText(op.summary)).toBeInTheDocument();
      }
    }
  });

  it('links to Swagger UI and the raw document', async () => {
    mockFetch(() => [200, fixture]);
    render(<MemoryRouter><ApiReferencePage /></MemoryRouter>);
    const swagger = await screen.findByRole('link', { name: /Open Swagger UI/ });
    expect(swagger).toHaveAttribute('href', '/docs');
    expect(screen.getByRole('link', { name: /Raw openapi.json/ })).toHaveAttribute('href', '/openapi.json');
  });

  it('filters operations by text', async () => {
    mockFetch(() => [200, fixture]);
    render(<MemoryRouter><ApiReferencePage /></MemoryRouter>);
    await screen.findByText(/8 operations/);
    const input = screen.getByLabelText('Filter operations');
    fireEvent.change(input, { target: { value: 'manifest' } });
    expect(screen.getByText('/v1/manifest/validate', { selector: 'code' })).toBeInTheDocument();
    expect(screen.queryByText('/v1/calls', { selector: 'code' })).toBeNull();
  });

  it('shows an error banner when openapi.json cannot be read', async () => {
    mockFetch(() => [500, { code: 'DOWN', message: 'api is down' }]);
    render(<MemoryRouter><ApiReferencePage /></MemoryRouter>);
    expect(await screen.findByText(/DOWN: api is down/)).toBeInTheDocument();
  });
});
