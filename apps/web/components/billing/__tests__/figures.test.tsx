import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Figures } from '../figures';

describe('The figures that sum up a page about money', () => {
  it('stand in one band, each amount in ink and in tabular figures', () => {
    render(
      <Figures
        label="Totaux des factures"
        figures={[
          { label: 'Facturé', value: '1 450,500 TND' },
          { label: 'En retard', value: '350,500 TND', note: '2 factures', role: 'negative' },
        ]}
      />,
    );

    const band = screen.getByRole('group', { name: 'Totaux des factures' });
    const late = within(band).getByText('350,500 TND');
    expect(late).toHaveClass('tabular-nums', 'text-foreground');
    // A hairline above and under, none of the cards of before.
    expect(band.querySelector('dl')).toHaveClass('border-y', 'border-hairline');
    expect(band.querySelector('.rounded-xl, .shadow-raised')).toBeNull();
  });

  it('mark what asks for an action with a shape before its name, never the amount', () => {
    render(
      <Figures
        label="Totaux"
        figures={[
          { label: 'Facturé', value: '1 450,500 TND' },
          { label: 'En retard', value: '350,500 TND', role: 'negative' },
        ]}
      />,
    );

    const name = screen.getByText('En retard');
    expect(name.querySelector('svg')).toHaveClass('text-negative');
    expect(screen.getByText('Facturé').querySelector('svg')).toBeNull();
    expect(screen.getByText('350,500 TND')).not.toHaveClass('text-negative');
  });

  it('turn the note of a figure into the button that shows what it counts', async () => {
    const onShow = vi.fn();
    render(
      <Figures
        label="Totaux"
        figures={[
          { label: 'En attente', value: '500,000 TND', note: '3 factures' },
          {
            label: 'En retard',
            value: '350,500 TND',
            note: '2 factures',
            show: { label: 'en retard, les afficher dans la liste', onShow },
          },
        ]}
      />,
    );

    await userEvent.click(
      screen.getByRole('button', { name: '2 factures en retard, les afficher dans la liste' }),
    );

    expect(onShow).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByText('3 factures')).toBeInTheDocument();
  });
});

describe('The band while its amounts are on their way', () => {
  it('says that the figures are loading, with the hairlines of the band already there', async () => {
    const { FiguresSkeleton } = await import('../figures');
    render(<FiguresSkeleton />);

    const waiting = screen.getByRole('status', { name: 'Chargement des indicateurs' });
    expect(waiting).toHaveAttribute('aria-busy', 'true');
    expect(waiting.firstElementChild).toHaveClass('border-y', 'border-hairline');
    expect(waiting.querySelectorAll('[aria-hidden="true"]')).toHaveLength(8);
  });

  it('keeps its room without its bars while the wait is too short to be seen', async () => {
    const { FiguresSkeleton } = await import('../figures');
    render(<FiguresSkeleton isShown={false} />);

    const waiting = screen.getByRole('status');
    expect(waiting.querySelectorAll('[aria-hidden="true"]')).toHaveLength(0);
    expect(waiting.firstElementChild?.children).toHaveLength(4);
  });
});
