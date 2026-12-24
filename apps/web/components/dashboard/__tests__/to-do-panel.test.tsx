import { render, screen } from '@testing-library/react';
import { Wallet } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { ToDoPanel, type ToDoItem } from '../to-do-panel';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const LATE_INVOICES: ToDoItem = {
  id: 'late-invoices',
  icon: Wallet,
  label: '3 factures en retard',
  detail: '1 250,000 TND à recouvrer',
  href: '/billing',
  cta: 'Voir',
  ctaName: 'Voir les factures en retard',
  tone: 'danger',
};

describe('ToDoPanel', () => {
  it('says how many there are, and leads to them', () => {
    render(<ToDoPanel items={[LATE_INVOICES]} />);

    expect(screen.getByText('3 factures en retard')).toBeInTheDocument();
    expect(screen.getByText('1 250,000 TND à recouvrer')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir les factures en retard' })).toHaveAttribute(
      'href',
      '/billing',
    );
  });

  it('says that nothing waits', () => {
    render(<ToDoPanel items={[]} />);

    expect(screen.getByText('Rien à traiter pour le moment.')).toBeInTheDocument();
  });
});
