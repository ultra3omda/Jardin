import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, type SentRequest } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { useUnpaid } from '@/lib/api/fees';
import { useToastStore } from '@/lib/ui/use-toast';

import { StudentDetail } from '../[id]/student-detail';
import { StudentsList } from '../students-list';
import { aStudentFile, CLASSES } from './a-student';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const archivedAt = '2026-11-30T09:00:00.000Z';
const LINA = aStudentFile({ archivedAt });
const NOUR = aStudentFile({ id: 's2', firstName: 'Nour', lastName: 'Mansour', archivedAt });
const ADAM = aStudentFile({ id: 's3', firstName: 'Adam', lastName: 'Zouari', archivedAt });

/** What the instalments that came back with a pupil amount to. */
const owing = (count: number, amount: number, late = 0) => ({ count, amount, late });

/** A school whose archive holds three pupils, and where the first one owes `again` once back. */
function school(again: ReturnType<typeof owing> | null, others: (typeof again)[] = []) {
  const back = (file: typeof LINA, owedAgain: typeof again = null) => ({
    ...file,
    archivedAt: null,
    owedAgain,
  });
  let isBack = false;
  return fakeSchoolRoutes({
    'GET /api/students': () => ({ items: [LINA, NOUR, ADAM], total: 3, page: 1, pageSize: 25 }),
    'GET /api/students/s1': () => (isBack ? back(LINA) : LINA),
    'POST /api/students/s1/restore': () => {
      isBack = true;
      return back(LINA, again);
    },
    'POST /api/students/s2/restore': () => back(NOUR, others[0]),
    'POST /api/students/s3/restore': () => back(ADAM, others[1]),
    'GET /api/classes': () => ({ items: CLASSES, total: CLASSES.length }),
    'GET /api/parent-relations': () => ({ items: [], total: 0 }),
    'GET /api/billing/unpaid': () => [],
  });
}

const said = () =>
  useToastStore.getState().toasts.map(({ message }) => message.replace(/[\u00a0\u202f]/g, ' '));
const restore = async (user: ReturnType<typeof userEvent.setup>, name = 'Restaurer') =>
  user.click(await screen.findByRole('button', { name }));

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  useToastStore.getState().clear();
});
afterEach(closeSchool);

describe('A pupil brought back with what the archiving had cancelled', () => {
  async function openArchive() {
    const user = userEvent.setup();
    renderScreen(<StudentsList />);
    await user.selectOptions(await screen.findByLabelText('Afficher'), 'Élèves archivés');
    return user;
  }

  it.each([
    [owing(7, 700), '7 échéances à venir, 700,000 TND, sont de nouveau à régler.'],
    [owing(1, 100), '1 échéance à venir, 100,000 TND, est de nouveau à régler.'],
    [owing(7, 700, 2), '7 échéances, 700,000 TND, sont de nouveau à régler, dont 2 en retard.'],
    [owing(1, 100, 1), '1 échéance en retard, 100,000 TND, est de nouveau à régler.'],
  ])('is announced with what they owe again: %o', async (again, owed) => {
    school(again);
    const user = await openArchive();

    await restore(user, 'Restaurer : Lina Ben Ali');

    await waitFor(() =>
      expect(said()).toEqual([`Lina Ben Ali est de retour dans les listes. ${owed}`]),
    );
  });

  it('is counted with the others when several are brought back', async () => {
    school(owing(7, 700.1), [null, owing(2, 200.2, 1)]);
    const user = await openArchive();

    await user.click(await screen.findByRole('checkbox', { name: 'Tout sélectionner' }));
    await restore(user);

    await waitFor(() =>
      expect(said()).toEqual([
        'Lina Ben Ali et 2 autres sont de retour dans les listes. 9 échéances, 900,300 TND, sont de nouveau à régler, dont 1 en retard.',
      ]),
    );
  });

  it('is announced on their own page too, and the screens about fees are read again', async () => {
    const Unpaid = () => <p>{useUnpaid({ when: 'late' }).data ? 'Lu' : 'En cours'}</p>;
    const sent: SentRequest[] = school(owing(7, 700));
    const user = userEvent.setup();
    renderScreen(
      <>
        <StudentDetail id="s1" />
        <Unpaid />
      </>,
    );
    const readings = () => sent.filter(({ path }) => path === '/api/billing/unpaid').length;
    await waitFor(() => expect(readings()).toBe(1));

    await restore(user);

    await waitFor(() =>
      expect(said()).toEqual([
        'Lina Ben Ali est de retour dans les listes. 7 échéances à venir, 700,000 TND, sont de nouveau à régler.',
      ]),
    );
    await waitFor(() => expect(readings()).toBe(2));
    expect(within(document.body).queryByRole('button', { name: 'Restaurer' })).toBeNull();
  });
});
