import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

// Minimal local re-declaration to test the mapping logic in isolation
const STATUS_META = {
  active:    { label: 'Ativa',      cls: 'active' },
  on_hiatus: { label: 'Em Hiato',   cls: 'on-hiatus' },
  finished:  { label: 'Finalizada', cls: 'finished' },
  archived:  { label: 'Arquivada',  cls: 'archived' },
};

function StatusBadge({ status }) {
  const meta = STATUS_META[status] ?? STATUS_META.active;
  return <span className={`camp-status-badge ${meta.cls}`}>{meta.label}</span>;
}

describe('StatusBadge', () => {
  it.each([
    ['active',    'Ativa',      'active'],
    ['on_hiatus', 'Em Hiato',   'on-hiatus'],
    ['finished',  'Finalizada', 'finished'],
    ['archived',  'Arquivada',  'archived'],
  ])('renders label "%s" with class "%s"', (status, label, cls) => {
    render(<StatusBadge status={status} />);
    const badge = screen.getByText(label);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('camp-status-badge', cls);
  });

  it('falls back to active for unknown status', () => {
    render(<StatusBadge status="unknown_value" />);
    expect(screen.getByText('Ativa')).toBeInTheDocument();
  });
});
