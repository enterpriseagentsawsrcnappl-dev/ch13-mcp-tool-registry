import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ArchitectureFlow } from './ArchitectureFlow';

describe('ArchitectureFlow', () => {
  it('labels every step of the tool call path', () => {
    render(<ArchitectureFlow />);
    for (const label of ['Agent', '1 Allowlist', '2 Schema', '3 Transport', 'Tool', '4 Call record', 'MCP server']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole('img', { name: /Tool call path/ })).toBeInTheDocument();
  });
});
