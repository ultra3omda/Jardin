import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import type { LeaveRequest } from '@/lib/api/hr';
import { useToastStore } from '@/lib/ui/use-toast';
import HrPage from '../page';
import { aLeave, allOf, ofRim, peopleRoutes } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const TAKEN: Record<string, number> = { 'amine 2026': 12, 'amine 2027': 3, 'salma 2027': 31 };

function school(leaves = [aLeave()], routes: Routes = {}): SentRequest[] {
  return fakeSchoolRoutes({
    ...peopleRoutes(),
    'GET /api/hr/leaves': () => allOf(...leaves),
    'GET /api/hr/leaves/balance': ({ query }) => {
      const [userId, year] = [query.get('userId') ?? 'me', Number(query.get('year') ?? 2026)];
      const takenDays = TAKEN[`${userId} ${year}`] ?? 0;
      return { userId, year, allowanceDays: 30, takenDays, remainingDays: 30 - takenDays };
    },
    ...routes,
  });
}

async function openLeaves() {
  const user = userEvent.setup();
  goTo('/fr/hr?tab=leaves');
  render(<HrPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');
  return user;
}

const rowOf = (name: string) => screen.getByRole('row', { name: new RegExp(name) });
const inRow = (name: string, button: string) =>
  within(rowOf(name)).getByRole('button', { name: new RegExp(`^${button}`) });
const inWindow = () => within(screen.getByRole('dialog'));
const written = (sent: SentRequest[]) =>
  sent
    .filter(({ method }) => method !== 'GET')
    .map(({ method, path, body }) => [method, path, body]);
const toasts = () => useToastStore.getState().toasts.map(({ message }) => message);
/** The years whose balance was asked for, once each. */
const yearsAsked = (sent: SentRequest[]) => [
  ...new Set(
    sent.filter(({ path }) => path.endsWith('/balance')).map(({ query }) => query.get('year')),
  ),
];

beforeEach(() => signIn('SCHOOL_ADMIN', 'me'));
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
});

describe('a leave written by the direction', () => {
  it('is for the employee who was chosen, with the days they have left', async () => {
    const sent = school([aLeave()], { 'POST /api/hr/leaves': () => aLeave() });
    const user = await openLeaves();

    await user.click(screen.getByRole('button', { name: 'Demander un congé' }));
    // Nobody is chosen yet: a request meant for somebody else would be one's own.
    expect(inWindow().getByLabelText('Pour')).toHaveDisplayValue('Choisir un employé…');
    await user.selectOptions(inWindow().getByLabelText('Pour'), 'Moi-même');
    expect(await inWindow().findByText(/0 jour pris sur 30, il en reste 30/)).toBeInTheDocument();
    await waitFor(() =>
      expect(inWindow().getByRole('option', { name: /Amine/ })).toBeInTheDocument(),
    );
    await user.selectOptions(inWindow().getByLabelText('Pour'), 'amine');
    expect(await inWindow().findByText(/12 jours pris sur 30, il en reste 18/)).toBeInTheDocument();
    await user.type(inWindow().getByLabelText('Début'), '2027-01-04');
    // In the year of the leave, which is not always the one in progress.
    expect(
      await inWindow().findByText('Congés payés en 2027 : 3 jours pris sur 30, il en reste 27.'),
    ).toBeInTheDocument();
    await user.type(inWindow().getByLabelText('Fin'), '2027-01-06');
    await user.click(inWindow().getByRole('button', { name: 'Envoyer la demande' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(written(sent)).toEqual([
      [
        'POST',
        '/api/hr/leaves',
        { userId: 'amine', type: 'PAID', startDate: '2027-01-04', endDate: '2027-01-06' },
      ],
    ]);
  });

  it('waits for the year to be typed whole before it asks what is left in it', async () => {
    const sent = school();
    const user = await openLeaves();

    await user.click(screen.getByRole('button', { name: 'Demander un congé' }));
    await user.selectOptions(inWindow().getByLabelText('Pour'), 'Moi-même');
    // What a browser gives while the four figures are typed one after the other.
    for (const value of ['0002-01-04', '0020-01-04', '0202-01-04', '2027-01-04']) {
      fireEvent.change(inWindow().getByLabelText('Début'), { target: { value } });
    }

    expect(await inWindow().findByText(/Congés payés en 2027/)).toBeInTheDocument();
    expect(yearsAsked(sent)).toEqual([null, '2027']);
  });

  it('is not sent before somebody was chosen, nor for days typed wrong', async () => {
    const sent = school();
    const user = await openLeaves();

    await user.click(screen.getByRole('button', { name: 'Demander un congé' }));
    await user.type(inWindow().getByLabelText('Début'), '2027-01-04');
    await user.type(inWindow().getByLabelText('Fin'), '2062-01-06');
    await user.click(inWindow().getByRole('button', { name: 'Envoyer la demande' }));

    expect(await inWindow().findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    await user.selectOptions(inWindow().getByLabelText('Pour'), 'Moi-même');
    await user.click(inWindow().getByRole('button', { name: 'Envoyer la demande' }));
    expect(await inWindow().findByText(/trop loin d'aujourd'hui/)).toBeInTheDocument();
    expect(written(sent)).toEqual([]);
  });

  it('waits for the employees when they could not be read', async () => {
    school([aLeave()], { 'GET /api/users/staff': () => refuseWith(500, 'X') });
    const user = await openLeaves();

    await user.click(screen.getByRole('button', { name: 'Demander un congé' }));

    expect(
      await inWindow().findByText('Impossible de charger la liste des employés.'),
    ).toBeInTheDocument();
    expect(inWindow().getByRole('button', { name: 'Envoyer la demande' })).toBeDisabled();
  });

  it('is not sent when it ends before it starts', async () => {
    const sent = school();
    const user = await openLeaves();

    await user.click(screen.getByRole('button', { name: 'Demander un congé' }));
    await user.type(inWindow().getByLabelText('Début'), '2027-01-06');
    await user.type(inWindow().getByLabelText('Fin'), '2027-01-04');
    await user.click(inWindow().getByRole('button', { name: 'Envoyer la demande' }));

    expect(await inWindow().findByText('La fin doit être après le début.')).toBeInTheDocument();
    expect(written(sent)).toEqual([]);
  });
});

describe('the leave of the staff', () => {
  it('says who asked, for when and why, whoever has left since', async () => {
    school([
      aLeave(),
      aLeave({
        id: 'l2',
        ...ofRim,
        status: 'CANCELLED',
        reason: null,
        days: 1,
        endDate: '2027-01-04T00:00:00.000Z',
      }),
      aLeave({
        id: 'l3',
        employeeName: 'Amine Gharbi',
        status: 'REJECTED',
        reviewNote: 'Trop d’absents ce jour-là.',
      }),
    ]);
    await openLeaves();

    expect(rowOf('Salma Gharbi')).toHaveTextContent('du 04/01/2027 au 06/01/2027');
    expect(rowOf('Salma Gharbi')).toHaveTextContent('Mariage de ma sœur');
    expect(rowOf('Rim Gharbi')).toHaveTextContent('Rim Gharbi (compte désactivé)');
    expect(rowOf('Rim Gharbi')).toHaveTextContent('Annulé');
    expect(within(rowOf('Rim Gharbi')).getByText('04/01/2027')).toBeInTheDocument();
    expect(rowOf('Amine Gharbi')).toHaveTextContent('Refusé');
    expect(rowOf('Amine Gharbi')).toHaveTextContent('Trop d’absents ce jour-là.');
    // A shape and a word for each: planned, without a follow-up, needs an action.
    const meaningOf = (name: string, word: string) =>
      within(rowOf(name)).getByText(word).getAttribute('data-status');
    expect([
      meaningOf('Salma Gharbi', 'En attente'),
      meaningOf('Rim Gharbi', 'Annulé'),
      meaningOf('Amine Gharbi', 'Refusé'),
    ]).toEqual(['info', 'neutral', 'negative']);
    // Nothing is left to decide about these two.
    expect(within(rowOf('Rim Gharbi')).queryAllByRole('button')).toEqual([]);
    expect(within(rowOf('Amine Gharbi')).queryAllByRole('button')).toEqual([]);
  });

  it('lets each line of a reason and of an answer run its own way', async () => {
    const reason = 'زواج أختي\nÀ Sfax';
    school([aLeave({ status: 'REJECTED', reason, reviewNote: 'Conseil de classe' })]);
    await openLeaves();

    const written = [/زواج أختي/, 'Conseil de classe'].map((text) => screen.getByText(text));
    written.forEach((text) => expect(text).toHaveAttribute('dir', 'auto'));
    expect(written[0]).toHaveClass('whitespace-pre-line');
  });

  it('shows a type and a status that this page does not know yet by their codes', async () => {
    const newer = { type: 'STUDY', status: 'ON_HOLD' } as unknown as Partial<LeaveRequest>;
    school([aLeave(newer)]);
    await openLeaves();

    expect(rowOf('Salma Gharbi')).toHaveTextContent(/STUDY.*ON_HOLD/);
    expect(within(rowOf('Salma Gharbi')).queryAllByRole('button')).toEqual([]);
  });

  it('is approved once the days left were seen', async () => {
    const sent = school([aLeave()], { 'POST /api/hr/leaves/leave-1/review': () => aLeave() });
    const user = await openLeaves();

    await user.click(inRow('Salma', 'Approuver'));
    expect(
      await inWindow().findByText(/Congés payés en 2027 : 31 jours pris sur 30, soit 1 de trop/),
    ).toBeInTheDocument();
    expect(written(sent)).toEqual([]);
    await user.click(inWindow().getByRole('button', { name: 'Approuver' }));

    await waitFor(() => expect(toasts()).toEqual(['Congé approuvé.']));
    expect(written(sent)).toEqual([
      ['POST', '/api/hr/leaves/leave-1/review', { status: 'APPROVED' }],
    ]);
  });

  it('is approved without a word of the paid leave when it is of another kind', async () => {
    const sick = aLeave({ id: 'l2', type: 'SICK', employeeName: 'Salma Gharbi (maladie)' });
    school([aLeave({ employeeName: 'Salma Gharbi (payé)' }), sick]);
    const user = await openLeaves();
    await user.click(inRow('payé', 'Approuver'));
    await inWindow().findByText(/Congés payés en 2027/);
    await user.click(inWindow().getByRole('button', { name: 'Annuler' }));

    await user.click(inRow('maladie', 'Approuver'));

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      /^Congé maladie du 04\/01\/2027 au 06\/01\/2027, pour Salma/,
    );
    expect(screen.getByRole('dialog')).not.toHaveTextContent(/Congés payés/);
  });

  it('is refused with a reason, that the employee reads', async () => {
    const sent = school([aLeave()], { 'POST /api/hr/leaves/leave-1/review': () => aLeave() });
    const user = await openLeaves();

    await user.click(inRow('Salma', 'Refuser'));
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/lira/);
    await user.click(inWindow().getByRole('button', { name: 'Refuser' }));
    expect(await inWindow().findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    expect(written(sent)).toEqual([]);

    await user.type(inWindow().getByLabelText('Motif du refus'), 'Conseil de classe');
    await user.click(inWindow().getByRole('button', { name: 'Refuser' }));

    await waitFor(() => expect(toasts()).toEqual(['Congé refusé.']));
    expect(written(sent)).toEqual([
      [
        'POST',
        '/api/hr/leaves/leave-1/review',
        { status: 'REJECTED', reviewNote: 'Conseil de classe' },
      ],
    ]);
  });

  it('is answered without a word of a notice to somebody who never opens Klasso', async () => {
    school([aLeave({ type: 'SICK', employeeHasAccess: false })]);
    const user = await openLeaves();

    for (const answer of ['Refuser', 'Approuver']) {
      await user.click(inRow('Salma', answer));
      expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/pour Salma Gharbi/);
      expect(screen.getByRole('dialog')).not.toHaveAccessibleDescription(/notification|lira/);
      await user.click(inWindow().getByRole('button', { name: /^(Annuler|Retour)$/ }));
    }
  });

  it('keeps the reason that was typed when the refusal does not go through', async () => {
    school([aLeave()], {
      'POST /api/hr/leaves/leave-1/review': () => refuseWith(409, 'LEAVE_ALREADY_REVIEWED'),
    });
    const user = await openLeaves();

    await user.click(inRow('Salma', 'Refuser'));
    await user.type(inWindow().getByLabelText('Motif du refus'), 'Conseil de classe');
    await user.click(inWindow().getByRole('button', { name: 'Refuser' }));

    expect(await inWindow().findByRole('alert')).toHaveTextContent(/déjà reçu une réponse/);
    expect(inWindow().getByLabelText('Motif du refus')).toHaveValue('Conseil de classe');
  });

  it('is cancelled once accepted, after a question', async () => {
    const sent = school([aLeave({ status: 'APPROVED' })], {
      'DELETE /api/hr/leaves/leave-1': () => null,
    });
    const user = await openLeaves();

    expect(within(rowOf('Salma')).queryByRole('button', { name: /^Approuver/ })).toBeNull();
    await user.click(inRow('Salma', 'Annuler'));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Annuler ce congé ?');
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/pour Salma Gharbi/);
    await user.click(inWindow().getByRole('button', { name: 'Annuler le congé' }));

    await waitFor(() => expect(toasts()).toEqual(['Congé annulé.']));
    expect(written(sent).map(([method, path]) => [method, path])).toEqual([
      ['DELETE', '/api/hr/leaves/leave-1'],
    ]);
  });

  it('is not answered by the person who asked', async () => {
    school([aLeave({ userId: 'me', employeeName: 'Test SCHOOL_ADMIN' })]);
    await openLeaves();

    const row = rowOf('SCHOOL_ADMIN');
    expect(within(row).queryByRole('button', { name: /^Approuver/ })).not.toBeInTheDocument();
    expect(row).toHaveTextContent('Une autre personne de la direction doit y répondre.');
  });

  it('can be kept to what waits for an answer, and says when nothing does', async () => {
    const sent = school([aLeave({ status: 'APPROVED' })], {
      'GET /api/hr/leaves': ({ query }) =>
        query.get('status') === 'PENDING' ? allOf() : allOf(aLeave({ status: 'APPROVED' })),
    });
    const user = await openLeaves();

    await user.selectOptions(screen.getByLabelText('Statut'), 'En attente');

    expect(
      await screen.findByText('Aucune demande avec le statut « En attente »'),
    ).toBeInTheDocument();
    const last = sent.filter(({ path }) => path === '/api/hr/leaves').at(-1);
    expect(last?.query.get('status')).toBe('PENDING');
  });
});
