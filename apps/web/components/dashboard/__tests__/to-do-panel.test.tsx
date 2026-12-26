import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LINE_GAP_MS, MAX_LINES, ToDoPanel, type ToDoItem } from '../to-do-panel';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const LATE_INVOICES: ToDoItem = {
  id: 'late-invoices',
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

  it.each([
    ['danger', 'negative', 'lucide-triangle-alert'],
    ['warn', 'caution', 'lucide-clock'],
    ['info', 'info', 'lucide-info'],
  ] as const)(
    'marks a line that is « %s » with the shape and the colour of « %s »',
    (tone, meaning, shape) => {
      render(<ToDoPanel items={[{ ...LATE_INVOICES, tone }]} />);

      const mark = screen.getByRole('listitem').querySelector('[data-status]');
      expect(mark).toHaveAttribute('data-status', meaning);
      expect(mark?.querySelector('svg')).toHaveClass(shape);
      // The line says the rest in words: the mark is for the eyes.
      expect(mark).toHaveAttribute('aria-hidden', 'true');
    },
  );

  it('is the only card of the first screen, and its buttons are outlines', () => {
    render(<ToDoPanel items={[LATE_INVOICES]} />);

    const card = screen.getByRole('region', { name: "À traiter aujourd'hui" });
    expect(card).toHaveClass('border-hairline', 'bg-card');
    const open = within(card).getByRole('link', { name: 'Voir les factures en retard' });
    expect(open).toHaveClass('border-control');
    expect(open).not.toHaveClass('bg-primary');
    expect(open).toHaveTextContent(/^Voir$/);
  });

  it('takes the title it is given, for a parent', () => {
    render(<ToDoPanel items={[LATE_INVOICES]} title="À faire" />);

    expect(screen.getByRole('region', { name: 'À faire' })).toBeInTheDocument();
  });
});

describe('The one orchestrated entrance of the app', () => {
  const MANY = Array.from({ length: MAX_LINES + 2 }, (_, index) => ({
    ...LATE_INVOICES,
    id: `line-${index}`,
  }));

  /** The panel as a page that was just loaded has it: nothing was shown yet. */
  async function freshPanel() {
    vi.resetModules();
    return (await import('../to-do-panel')).ToDoPanel;
  }

  it('brings five lines at most, one after the other, 40 ms apart', async () => {
    const Fresh = await freshPanel();
    render(<Fresh items={MANY} />);

    const lines = screen.getAllByRole('listitem');
    expect(lines).toHaveLength(MAX_LINES);
    expect(LINE_GAP_MS).toBe(40);
    expect(lines.map((line) => line.style.animationDelay)).toEqual([
      '0ms',
      '40ms',
      '80ms',
      '120ms',
      '160ms',
    ]);
  });

  it('moves nothing for who asked for less motion', async () => {
    const Fresh = await freshPanel();
    render(<Fresh items={MANY} />);

    for (const line of screen.getAllByRole('listitem')) {
      expect(line).toHaveClass('motion-safe:animate-line-in');
      expect(line.className).not.toMatch(/(^| )animate-/);
    }
  });

  it('plays at the first display only', async () => {
    const Fresh = await freshPanel();
    const first = render(<Fresh items={MANY} />);
    first.unmount();
    render(<Fresh items={MANY} />);

    for (const line of screen.getAllByRole('listitem')) {
      expect(line).not.toHaveClass('motion-safe:animate-line-in');
      expect(line.style.animationDelay).toBe('');
    }
  });
});
