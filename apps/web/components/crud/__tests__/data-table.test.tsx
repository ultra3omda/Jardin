import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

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
