/** What one pupil owes: the form of an invoice leads there, and the page finds it by itself. */
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { pupil } from '@/lib/api/__tests__/fake-school-api';
import { inLocale } from '@/lib/test-utils/in-locale';

import UnpaidPage from '../page';
import { asked, close, LINA, open, rowOf } from './open-unpaid';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

afterEach(close);

const DIRECTORY = {
  'GET /api/students/directory': () => ({ items: [pupil('s1', 'Lina', 'Ben Ali')], total: 1 }),
};
const tab = (name: string) => screen.getByRole('tab', { name });

describe('What one pupil owes', () => {
  it('is shown when the address names the pupil, on what is to come when it says so', async () => {
    const { sent } = open(() => [LINA], DIRECTORY, { student: 's1', when: 'upcoming' });
    await rowOf(/Lina/);

    expect(asked(sent)).toEqual({ when: 'upcoming', studentId: 's1' });
    expect(tab('À venir')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Élève')).toHaveTextContent('Lina Ben Ali');
  });

  it.each([{ student: 's1' }, { student: 's1', when: 'someday' }])(
    'starts with what is late otherwise: %o',
    async (address) => {
      const { sent } = open(() => [LINA], DIRECTORY, address);
      await rowOf(/Lina/);

      expect(asked(sent)).toEqual({ when: 'late', studentId: 's1' });
      expect(tab('En retard')).toHaveAttribute('aria-selected', 'true');
    },
  );

  it('is left for what everybody owes', async () => {
    const { sent, user } = open(() => [LINA], DIRECTORY, { student: 's1' });

    await user.click(await screen.findByRole('button', { name: 'Effacer Lina Ben Ali' }));

    await waitFor(() => expect(asked(sent)).toEqual({ when: 'late' }));
  });

  it('is left by the menu as well, which leads to the page without a pupil', async () => {
    const { sent, page } = open(() => [LINA], DIRECTORY, { student: 's1' });
    await rowOf(/Lina/);

    page.rerender(inLocale(<UnpaidPage searchParams={{}} />, 'fr'));

    await waitFor(() => expect(asked(sent)).toEqual({ when: 'late' }));
  });

  it('is found by the name of the pupil', async () => {
    const { sent, user } = open(() => [LINA], DIRECTORY);
    await rowOf(/Lina/);

    await user.click(screen.getByLabelText('Élève'));
    await user.type(await screen.findByRole('combobox', { name: /rechercher/i }), 'lina');
    await user.click(await screen.findByRole('option', { name: /Lina/ }));

    await waitFor(() => expect(asked(sent)).toEqual({ when: 'late', studentId: 's1' }));
  });

  it('may be nothing, and everybody is one press away', async () => {
    const { sent, user } = open(() => [], DIRECTORY, { student: 's1' });

    await user.click(await screen.findByRole('button', { name: 'Tout afficher' }));

    expect(await screen.findByText('Aucune échéance en retard')).toBeInTheDocument();
    expect(asked(sent)).toEqual({ when: 'late' });
  });
});
