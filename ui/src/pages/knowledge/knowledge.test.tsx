import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { GlossaryPage } from './GlossaryPage';
import { AboutPage } from './AboutPage';
import { CodeExplainerPage } from './CodeExplainerPage';
import { GLOSSARY } from '../../content/glossary';
import { NOT_EXERCISED } from '../../content/about';

describe('knowledge base pages', () => {
  it('glossary shows every term and filters by search text', () => {
    render(<MemoryRouter><GlossaryPage /></MemoryRouter>);
    expect(screen.getByText(`${GLOSSARY.length} terms from this project. Each one shows where it appears in the code.`)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search terms'), { target: { value: 'idempotency' } });
    expect(screen.getByRole('heading', { level: 3, name: 'Idempotency key' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: 'Allowlist' })).toBeNull();
  });

  it('about quotes the not-exercised list and shows a status for each criterion', () => {
    render(<MemoryRouter><AboutPage /></MemoryRouter>);
    expect(screen.getByText(NOT_EXERCISED[0])).toBeInTheDocument();
    expect(screen.getAllByText('Met offline').length).toBeGreaterThanOrEqual(4);
    expect(screen.getByText('Not run')).toBeInTheDocument();
  });

  it('code explainer switches between its tabs', () => {
    render(<MemoryRouter><CodeExplainerPage /></MemoryRouter>);
    expect(screen.getByText('app/gateway.py')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Request flow' }));
    expect(screen.getByText('1. Route receives the call')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Tests' }));
    expect(screen.getByText('tests/unit/test_gateway.py')).toBeInTheDocument();
  });
});
