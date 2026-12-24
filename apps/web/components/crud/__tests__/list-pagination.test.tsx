import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { ListPagination } from '../list-pagination';

function List({ first = 1, totals }: { first?: number; totals: number[] }) {
  const t = useTranslations('homework');
  const [page, setPage] = useState(first);
  const [step, setStep] = useState(0);
  const total = totals[step] ?? 0;
  return (
    <>
      <button onClick={() => setStep(step + 1)}>Supprimer</button>
      <ListPagination
        page={page}
        pageSize={10}
        total={total}
        counted={t('count', { count: total })}
        onPage={setPage}
      />
    </>
  );
}

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

describe('ListPagination', () => {
  it('goes from the first page to the last', async () => {
    render(<List totals={[21]} />);
    expect(screen.getByText('21 devoirs')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled();

    await press('Suivant');
    await press('Suivant');

    expect(screen.getByText('Page 3 sur 3')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled();
  });

  it.each([
    [0, '0 devoir'],
    [1, '1 devoir'],
    [2, '2 devoirs'],
  ])('counts %i as "%s"', (total, words) => {
    render(<List totals={[total]} />);

    expect(screen.getByText(words)).toBeTruthy();
  });

  it('shows no way to other pages when everything fits on one', () => {
    render(<List totals={[10]} />);

    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('comes back to the last page when the one shown no longer exists', async () => {
    render(<List first={3} totals={[21, 20]} />);

    await press('Supprimer');

    expect(screen.getByText('Page 2 sur 2')).toBeTruthy();
  });
});
