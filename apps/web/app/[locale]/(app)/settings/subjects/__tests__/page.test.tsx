import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import type { SchoolSubject } from '@/lib/api/subjects';
import {
  accepts,
  fakeGradebook,
  gradebookTab,
  refuses,
} from '@/lib/grades/__tests__/fake-gradebook';
import SubjectsSettingsPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const LIST = '/api/subjects';

const subject = (id: string, name: string, given: Partial<SchoolSubject> = {}): SchoolSubject => ({
  id,
  name,
  code: null,
  emoji: null,
  coefficient: 1,
  levels: [],
  archivedAt: null,
  isUsed: false,
  ...given,
});
const SUBJECTS = [
  subject('m1', 'Calcul', { emoji: '📐', coefficient: 4, levels: ['CP', 'CE1'], isUsed: true }),
  subject('m2', 'Dessin'),
  subject('m3', 'Histoire', { levels: ['CM1', 'CM2'] }),
  subject('m4', 'Latin', { archivedAt: '2026-10-01T08:00:00.000Z', isUsed: true }),
];
const withSubjects = (items = SUBJECTS) => ({ [LIST]: () => ({ items, total: items.length }) });

const open = () => {
  render(<SubjectsSettingsPage />, { wrapper: gradebookTab() });
  return userEvent.setup();
};
const press = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole('button', { name }));
const levels = () => screen.getByLabelText(/Niveaux concernés/);

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(() => {
  closeSchool();
});

describe('the subjects of a school', () => {
  it('can be deleted when nothing uses them, archived otherwise', async () => {
    const { requested } = fakeGradebook(withSubjects());
    open();

    expect(await screen.findByRole('row', { name: /Calcul/ })).toHaveTextContent('CPCE14');
    expect(screen.getByRole('button', { name: 'Archiver : Calcul' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Supprimer : Calcul' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Supprimer : Dessin' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archiver : Dessin' })).not.toBeInTheDocument();
    const archived = within(screen.getByRole('region', { name: 'Matières archivées' }));
    expect(archived.getByText('Latin')).toBeInTheDocument();
    expect(archived.getByRole('button', { name: 'Restaurer : Latin' })).toBeInTheDocument();
    expect(requested).toEqual([`${LIST}?includeArchived=true`]);
  });

  it('are archived once confirmed, and brought back', async () => {
    const { sent } = fakeGradebook(withSubjects(), {
      'PATCH /api/subjects/m1': accepts(),
      'PATCH /api/subjects/m4': accepts(),
    });
    const user = open();

    await press(user, 'Archiver : Calcul');
    const question = within(screen.getByRole('dialog'));
    expect(question.getByText(/Ses notes sont gardées/)).toBeInTheDocument();
    expect(sent).toEqual([]);
    await user.click(question.getByRole('button', { name: 'Archiver' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await press(user, 'Restaurer : Latin');
    await waitFor(() =>
      expect(sent.map(({ path, body }) => [path, body])).toEqual([
        ['/api/subjects/m1', { archived: true }],
        ['/api/subjects/m4', { archived: false }],
      ]),
    );
  });

  it('are deleted once confirmed; a refusal is a sentence', async () => {
    const { sent } = fakeGradebook(withSubjects(), {
      'DELETE /api/subjects/m2': refuses(409, 'SUBJECT_IN_USE'),
    });
    const user = open();

    await press(user, 'Supprimer : Dessin');
    expect(sent).toEqual([]);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Cette matière sert déjà à des évaluations ou à des devoirs : vous pouvez l'archiver",
    );
  });

  it('are not said to be missing when they could not be loaded', async () => {
    let isDown = true;
    fakeGradebook({ [LIST]: () => (isDown ? refuse(503) : { items: SUBJECTS }) });
    const user = open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger');
    expect(screen.queryByText(/Aucune matière/)).not.toBeInTheDocument();

    isDown = false;
    await press(user, 'Réessayer');

    expect(await screen.findByRole('row', { name: /Calcul/ })).toBeInTheDocument();
  });
});

describe('the subject form', () => {
  it('shows the levels of the subject it was opened for', async () => {
    fakeGradebook(withSubjects());
    const user = open();

    await press(user, 'Modifier : Calcul');
    expect(levels()).toHaveValue('CP, CE1');
    await press(user, 'Annuler');
    await press(user, 'Modifier : Histoire');
    expect(levels()).toHaveValue('CM1, CM2');
    await press(user, 'Annuler');
    await press(user, 'Nouvelle matière');
    expect(levels()).toHaveValue('');
    expect(screen.getByLabelText(/Nom/)).toHaveValue('');
  });

  it('sends what was typed, each level once, and only once', async () => {
    let record: (answer: Response) => void = () => undefined;
    const { sent } = fakeGradebook(withSubjects(), {
      'POST /api/subjects': () => new Promise((resolve) => (record = resolve)),
    });
    const user = open();

    await press(user, 'Nouvelle matière');
    await user.type(screen.getByLabelText(/Nom/), '  Musique ');
    await user.clear(screen.getByLabelText(/Coefficient/));
    await user.type(screen.getByLabelText(/Coefficient/), '2,5');
    await user.type(levels(), 'CP, CE1 ، CP,, CE2');
    const add = screen.getByRole('button', { name: 'Créer' });
    await user.click(add);
    expect(add).toBeDisabled();
    await user.click(add);

    record(accepts()());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent.map(({ body }) => body)).toEqual([
      { name: 'Musique', emoji: '', coefficient: 2.5, levels: ['CP', 'CE1', 'CE2'] },
    ]);
  });

  it('keeps what was typed and says why the API refused it', async () => {
    fakeGradebook(withSubjects(), {
      'PATCH /api/subjects/m2': refuses(400, 'SUBJECT_ALREADY_EXISTS'),
    });
    const user = open();

    await press(user, 'Modifier : Dessin');
    await user.clear(screen.getByLabelText(/Nom/));
    await user.type(screen.getByLabelText(/Nom/), 'Calcul');
    await press(user, 'Enregistrer');

    expect(await screen.findByRole('alert')).toHaveTextContent('Une matière porte déjà ce nom.');
    expect(screen.getByLabelText(/Nom/)).toHaveValue('Calcul');
  });

  it('says what is wrong before sending anything', async () => {
    const { sent } = fakeGradebook(withSubjects());
    const user = open();

    await press(user, 'Nouvelle matière');
    await user.clear(screen.getByLabelText(/Coefficient/));
    await user.type(screen.getByLabelText(/Coefficient/), '12');
    await press(user, 'Créer');

    await screen.findAllByRole('alert');
    expect(screen.getByLabelText(/Nom/)).toHaveAccessibleDescription('Ce champ est obligatoire.');
    expect(screen.getByLabelText(/Coefficient/)).toHaveAccessibleDescription(
      /Écrivez 10 ou moins\./,
    );
    expect(sent).toEqual([]);
  });
});

describe('a school without any subject offered', () => {
  it.each([
    ['none at all', []],
    ['archived ones only', [SUBJECTS[3]!]],
  ])('has one button to add the first, in the empty page (%s)', async (_, items) => {
    fakeGradebook(withSubjects(items));
    const user = open();
    expect(await screen.findByRole('status', { name: 'Aucune matière' })).toBeInTheDocument();

    // `getByRole` would refuse two of them: the one of the page head is gone.
    await user.click(screen.getByRole('button', { name: 'Nouvelle matière' }));

    expect(screen.getByRole('dialog', { name: 'Nouvelle matière' })).toBeInTheDocument();
  });
});
