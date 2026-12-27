import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RowLink } from '@/components/ui/data-table';

import { DataCell, DataRow, DataTable } from '../data-table';

const COLUMNS = [
  { name: 'Tout choisir', control: <input type="checkbox" aria-label="Tout choisir" /> },
  { name: 'Montant', isNumber: true },
  { name: 'Actions', isActions: true },
];

describe('The table of the pages about money', () => {
  it('names its columns, and only says the one of the buttons', () => {
    render(
      <DataTable label="Factures" columns={COLUMNS}>
        <DataRow>
          <DataCell />
          <DataCell isNumber>80,000 TND</DataCell>
          <DataCell />
        </DataRow>
      </DataTable>,
    );

    const table = screen.getByRole('table', { name: 'Factures' });
    const [choose, amount, actions] = within(table).getAllByRole('columnheader');
    expect(within(choose).getByRole('checkbox', { name: 'Tout choisir' })).toBeInTheDocument();
    expect(amount).toHaveClass('text-end');
    expect(within(actions).getByText('Actions')).toHaveClass('sr-only');
    // Or the whole page would slide on a phone, with what is only heard.
    expect(table.parentElement).toHaveClass('relative', 'overflow-x-auto');
  });
});

describe('A row of the table of the pages about money', () => {
  it('opens its page by a click on it or by its link, when it is given one', async () => {
    const { router } = await import('@/lib/api/__tests__/fake-navigation');
    const { default: userEvent } = await import('@testing-library/user-event');
    router.push.mockClear();
    render(
      <DataTable label="Clôtures" columns={[{ name: 'Jour' }]}>
        <DataRow href="/caisse/closures/till-1">
          <DataCell>
            <RowLink label="Voir : 5 octobre">5 octobre</RowLink>
          </DataCell>
          <DataCell>Sami Gharbi</DataCell>
        </DataRow>
        <DataRow>
          <DataCell>6 octobre</DataCell>
        </DataRow>
      </DataTable>,
    );
    const [, opening, plain] = screen.getAllByRole('row');

    await userEvent.click(within(opening!).getByText('Sami Gharbi'));
    expect(router.push.mock.calls).toEqual([['/caisse/closures/till-1']]);
    // The link of the row goes to the same page: it is what the keyboard reaches.
    expect(within(opening!).getByRole('link', { name: 'Voir : 5 octobre' })).toHaveAttribute(
      'href',
      '/caisse/closures/till-1',
    );
    expect(opening).not.toHaveAttribute('tabindex');

    // A row without a page is not a stop for the keyboard, and a click on it goes nowhere.
    await userEvent.click(within(plain!).getByText('6 octobre'));
    expect(plain).not.toHaveAttribute('tabindex');
    expect(router.push).toHaveBeenCalledTimes(1);
  });
});
