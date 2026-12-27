import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  accepts,
  fakeGradebook,
  gradebookTab,
  refuses,
  TERMS,
  todayIs,
} from '@/lib/grades/__tests__/fake-gradebook';
import { choicesOf, named } from '@/lib/test-utils/row-menu';
import GradePeriodsSettingsPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const LIST = '/api/grade-periods';
const terms = { [LIST]: () => ({ items: TERMS, total: TERMS.length }) };

const open = () => {
  render(<GradePeriodsSettingsPage />, { wrapper: gradebookTab() });
  return userEvent.setup();
};
const press = async (user: UserEvent, name: string | RegExp) => user.click(await named(user, name));
const answer = (user: UserEvent, name: string) =>
  user.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
async function fill(user: UserEvent, label: RegExp, value: string) {
  await user.clear(screen.getByLabelText(label));
  if (value) await user.type(screen.getByLabelText(label), value);
}

beforeEach(() => {
  todayIs('2027-02-10');
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('the terms of a school', () => {
  it('say which year they belong to, and which one runs', async () => {
    fakeGradebook(terms);
    open();

    const rows = (await screen.findAllByRole('row')).slice(1).map((row) => row.textContent);
    expect(rows).toEqual([
      expect.stringContaining('2026-202715/09/202619/12/2026Clôturée'),
      expect.stringContaining('2026-202704/01/202720/03/2027En cours'),
      expect.stringContaining('2026-202705/04/202730/06/2027Ouverte'),
      expect.stringContaining('2025-202606/04/202630/06/2026Ouverte'),
    ]);
    // On a phone the dates are under the name, in one line.
    expect(rows[0]).toContain('Trimestre 1du 15/09/2026 au 19/12/2026');
  });

  it('are closed once confirmed', async () => {
    const { sent } = fakeGradebook(terms, { [`PATCH ${LIST}/t2`]: accepts() });
    const user = open();

    await press(user, 'Clôturer : Trimestre 2 2026-2027');
    expect(screen.getByRole('dialog')).toHaveTextContent('ne pourront plus être modifiées');
    expect(sent).toEqual([]);
    await answer(user, 'Clôturer');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent.map(({ body }) => body)).toEqual([{ isClosed: true }]);
  });

  it('can be reopened, knowing that it leaves a trace', async () => {
    const { sent } = fakeGradebook(terms, { [`PATCH ${LIST}/t1`]: accepts() });
    const user = open();
    expect(await screen.findByRole('row', { name: /Trimestre 1/ })).toBeInTheDocument();
    expect(await choicesOf(user, 'Trimestre 1 2026-2027')).not.toContain('Clôturer');

    await press(user, 'Rouvrir : Trimestre 1 2026-2027');
    expect(screen.getByRole('dialog')).toHaveTextContent('enregistrée à votre nom');
    await answer(user, 'Rouvrir');

    await waitFor(() => expect(sent.map(({ body }) => body)).toEqual([{ isClosed: false }]));
  });

  it('are kept when they contain tests, with the reason', async () => {
    fakeGradebook(terms, { [`DELETE ${LIST}/t3`]: refuses(400, 'PERIOD_IN_USE') });
    const user = open();

    await press(user, 'Supprimer : Trimestre 3 2026-2027');
    await answer(user, 'Supprimer');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cette période contient des évaluations ou des bulletins',
    );
  });

  it('are not said to be missing when they could not be loaded', async () => {
    let isDown = true;
    fakeGradebook({ [LIST]: () => (isDown ? refuse(503) : { items: TERMS }) });
    const user = open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger');
    expect(screen.queryByText(/Aucune période/)).not.toBeInTheDocument();

    isDown = false;
    await press(user, 'Réessayer');

    expect(await screen.findByRole('row', { name: /Trimestre 1/ })).toBeInTheDocument();
  });
});

describe('the term form', () => {
  it('says which school year the dates are in', async () => {
    const { sent } = fakeGradebook(terms, { [`POST ${LIST}`]: accepts() });
    const user = open();

    await press(user, 'Nouvelle période');
    await fill(user, /Nom/, 'Trimestre 1');
    await fill(user, /Date de début/, '2027-08-30');
    expect(screen.getByText('Année scolaire 2027-2028')).toBeInTheDocument();
    await fill(user, /Date de fin/, '2027-12-18');
    await press(user, 'Créer');

    await waitFor(() =>
      expect(sent.map(({ body }) => body)).toEqual([
        { name: 'Trimestre 1', startDate: '2027-08-30', endDate: '2027-12-18' },
      ]),
    );
  });

  it('starts from the term it was opened for, and does not move it to another year', async () => {
    const { sent } = fakeGradebook(terms, { [`PATCH ${LIST}/t1`]: accepts() });
    const user = open();

    await press(user, 'Modifier : Trimestre 3 2025-2026');
    await press(user, 'Annuler');
    await press(user, 'Modifier : Trimestre 1 2026-2027');
    expect(screen.getByLabelText(/Nom/)).toHaveValue('Trimestre 1');
    expect(screen.getByLabelText(/Date de début/)).toHaveValue('2026-09-15');

    await fill(user, /Date de début/, '2027-09-15');
    await fill(user, /Date de fin/, '2027-12-18');
    await press(user, 'Enregistrer');
    expect(
      await screen.findByText(/pas dans l'année 2026-2027 : créez plutôt une nouvelle période/),
    ).toBeInTheDocument();
    expect(sent).toEqual([]);

    await fill(user, /Date de début/, '2026-09-20');
    await fill(user, /Date de fin/, '2026-12-19');
    await press(user, 'Enregistrer');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].body).toEqual({
      name: 'Trimestre 1',
      startDate: '2026-09-20',
      endDate: '2026-12-19',
    });
  });

  it('waits for a whole date: a year can be typed with five digits', async () => {
    const { sent } = fakeGradebook(terms);
    const user = open();

    await press(user, 'Nouvelle période');
    await fill(user, /Nom/, 'Trimestre 1');
    fireEvent.change(screen.getByLabelText(/Date de début/), { target: { value: '20277-09-15' } });
    fireEvent.change(screen.getByLabelText(/Date de fin/), { target: { value: '20277-12-18' } });
    await press(user, 'Créer');

    await screen.findAllByRole('alert');
    expect(screen.getByLabelText(/Date de début/)).toHaveAccessibleDescription(
      /Choisissez une date\./,
    );
    expect(sent).toEqual([]);
  });

  it('refuses dates that are missing or in the wrong order', async () => {
    const { sent } = fakeGradebook(terms);
    const user = open();

    await press(user, 'Nouvelle période');
    await press(user, 'Créer');
    await screen.findAllByRole('alert');
    expect(screen.getByLabelText(/Nom/)).toHaveAccessibleDescription('Ce champ est obligatoire.');
    for (const label of [/Date de début/, /Date de fin/]) {
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(/Choisissez une date\./);
    }

    await fill(user, /Nom/, 'Trimestre 1');
    await fill(user, /Date de début/, '2027-12-18');
    await fill(user, /Date de fin/, '2027-09-15');
    await press(user, 'Créer');

    await screen.findByText('La fin doit être après le début.');
    expect(sent).toEqual([]);
  });

  it('keeps what was typed when the name is taken', async () => {
    fakeGradebook(terms, { [`PATCH ${LIST}/t2`]: refuses(400, 'PERIOD_ALREADY_EXISTS') });
    const user = open();

    await press(user, 'Modifier : Trimestre 2 2026-2027');
    await fill(user, /Nom/, 'Trimestre 1');
    await press(user, 'Enregistrer');

    expect(await screen.findByRole('alert')).toHaveTextContent('Une période porte déjà ce nom');
    expect(screen.getByLabelText(/Nom/)).toHaveValue('Trimestre 1');
  });
});

describe('the state of a term', () => {
  it('is a word with a shape, in the colour of what it means', async () => {
    fakeGradebook(terms);
    open();

    const closed = await screen.findByText('Clôturée');
    expect(closed).toHaveAttribute('data-status', 'neutral');
    expect(closed.querySelector('svg')).not.toBeNull();
    expect(screen.getByText('En cours')).toHaveAttribute('data-status', 'positive');
    for (const state of screen.getAllByText('Ouverte')) {
      expect(state).toHaveAttribute('data-status', 'positive');
      expect(state.querySelector('svg')).not.toBeNull();
    }
  });
});

describe('a school without any term', () => {
  it('has one button to add the first, in the empty page', async () => {
    fakeGradebook({ [LIST]: () => ({ items: [], total: 0 }) });
    const user = open();
    expect(await screen.findByRole('status', { name: 'Aucune période' })).toBeInTheDocument();

    // `getByRole` would refuse two of them: the one of the page head is gone.
    await user.click(screen.getByRole('button', { name: 'Nouvelle période' }));

    expect(screen.getByRole('dialog', { name: 'Nouvelle période' })).toBeInTheDocument();
  });
});
