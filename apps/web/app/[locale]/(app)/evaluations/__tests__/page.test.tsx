import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { router } from '@/lib/api/__tests__/fake-navigation';
import { closeSchool, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import type { Evaluation } from '@/lib/api/evaluations';
import {
  accepts,
  fakeGradebook,
  gradebookTab,
  refuses,
  TERMS,
  todayIs,
} from '@/lib/grades/__tests__/fake-gradebook';
import EvaluationsPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const CLASSES = [
  { id: 'c1', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c2', name: 'CE1-A', level: 'CE1', schoolYear: '2026-2027' },
  { id: 'c-old', name: 'CP-A', level: 'CP', schoolYear: '2025-2026' },
];
const MATHS = { id: 'm', name: 'Mathématiques', emoji: null, coefficient: 2, levels: [] };
const FRENCH = { id: 'f', name: 'Français', emoji: null, coefficient: 2, levels: [] };

function dictation(overrides: Partial<Evaluation> = {}): Evaluation {
  return {
    id: 'e1',
    title: 'Dictée 4',
    date: '2027-02-02T00:00:00.000Z',
    maxScore: 10,
    classId: 'c1',
    className: 'CP-A',
    subjectId: 'f',
    subjectName: 'Français',
    subjectEmoji: null,
    gradePeriodId: 't2',
    gradePeriodName: 'Trimestre 2',
    schoolYear: '2026-2027',
    isPeriodClosed: false,
    gradeCount: 0,
    ...overrides,
  };
}

function school(evaluations: Evaluation[], total = evaluations.length) {
  return {
    '/api/evaluations': ({ searchParams }: URL) => ({
      items: evaluations,
      total,
      page: Number(searchParams.get('page') ?? 1),
      pageSize: 25,
    }),
    '/api/classes': () => ({ items: CLASSES, total: CLASSES.length }),
    '/api/subjects': () => ({ items: [FRENCH, MATHS], total: 2 }),
    '/api/grade-periods': () => ({ items: TERMS, total: TERMS.length }),
  };
}

const MARKS_OF_DICTATION = '/classes/c1/grades?period=t2&evaluation=e1';

async function openPage() {
  const user = userEvent.setup();
  render(<EvaluationsPage />, { wrapper: gradebookTab() });
  await screen.findByRole('option', { name: 'CE1-A' });
  return user;
}

/** What the list was asked for, request after request. */
const lists = (requested: string[]) =>
  requested
    .filter((path) => path.startsWith('/api/evaluations'))
    .map((path) => Object.fromEntries(new URL(path, 'http://school.test').searchParams));
const dialog = () => within(screen.getByRole('dialog'));

beforeEach(() => {
  signIn('TEACHER');
  todayIs('2027-02-10');
  router.push.mockClear();
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('the list of evaluations', () => {
  it('is asked page by page, and filtered by the API', async () => {
    const { requested } = fakeGradebook(school([dictation()], 60));
    const user = await openPage();
    expect(await screen.findByText('Dictée 4')).toBeInTheDocument();
    expect(screen.getByText('60 évaluations')).toBeInTheDocument();
    expect(screen.getByText('Page 1 sur 3')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Suivant/ }));
    expect(await screen.findByText('Page 2 sur 3')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Classe'), 'c2');
    await user.selectOptions(screen.getByLabelText('Matière'), 'm');

    await waitFor(() =>
      expect(lists(requested).at(-1)).toEqual({ classId: 'c2', subjectId: 'm', page: '1' }),
    );
    expect(lists(requested)[0]).toEqual({ page: '1' });
  });

  it('is never shown empty because it could not be loaded', async () => {
    let isDown = true;
    const reads = school([dictation()]);
    fakeGradebook({
      ...reads,
      '/api/evaluations': (url: URL) => (isDown ? refuse(503) : reads['/api/evaluations'](url)),
    });
    const user = await openPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de charger les évaluations.',
    );
    expect(screen.queryByText('Aucune évaluation')).not.toBeInTheDocument();

    isDown = false;
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('Dictée 4')).toBeInTheDocument();
  });

  it('offers the terms of the year of the chosen class only', async () => {
    fakeGradebook(school([dictation()]));
    const user = await openPage();
    await user.selectOptions(screen.getByLabelText('Période'), 't2');

    await user.selectOptions(screen.getByLabelText('Classe'), 'c-old');

    const terms = within(screen.getByLabelText('Période')).getAllByRole('option');
    expect(terms.map((option) => option.textContent)).toEqual([
      'Toutes les périodes',
      'Trimestre 3',
    ]);
    expect(screen.getByLabelText('Période')).toHaveValue('');
  });

  it('leads to the marks of that very evaluation, by a click anywhere on its row', async () => {
    fakeGradebook(school([dictation()]));
    const user = await openPage();

    const row = await screen.findByRole('row', { name: /Dictée 4/ });
    await user.click(within(row).getByText('CP-A'));

    expect(router.push).toHaveBeenCalledWith(MARKS_OF_DICTATION);
    // The row is the way in: no link at its end repeats it.
    expect(screen.queryByRole('link', { name: /Notes/ })).not.toBeInTheDocument();
  });

  it('leads there by the link of its title too, the one stop of the row for the keyboard', async () => {
    fakeGradebook(school([dictation()]));
    await openPage();
    const row = await screen.findByRole('row', { name: /Dictée 4/ });

    expect(within(row).getByRole('link', { name: 'Dictée 4' })).toHaveAttribute(
      'href',
      MARKS_OF_DICTATION,
    );
    expect(within(row).getAllByRole('link')).toHaveLength(1);
    expect(row).not.toHaveAttribute('tabindex');
  });

  it('keeps the buttons of a row to themselves: correcting does not open the marks', async () => {
    fakeGradebook(school([dictation()]));
    const user = await openPage();

    await user.click(await screen.findByRole('button', { name: 'Modifier : Dictée 4' }));

    expect(dialog().getByLabelText(/Titre/)).toHaveValue('Dictée 4');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('writes the scale and the number of marks as numbers, ending on one line', async () => {
    fakeGradebook(school([dictation({ gradeCount: 24 })]));
    await openPage();

    const row = within(await screen.findByRole('row', { name: /Dictée 4/ }));
    expect(row.getByRole('cell', { name: '10' })).toHaveClass('text-end', 'tabular-nums');
    expect(row.getByRole('cell', { name: '24' })).toHaveClass('text-end', 'tabular-nums');
  });

  it('leaves an evaluation of a closed term as it is', async () => {
    fakeGradebook(
      school([
        dictation({ gradePeriodId: 't1', gradePeriodName: 'Trimestre 1', isPeriodClosed: true }),
      ]),
    );
    const user = await openPage();

    const row = within(await screen.findByRole('row', { name: /Dictée 4/ }));
    // A shape and a word, in the colour of what has no follow-up.
    expect(row.getByText('Clôturée')).toHaveAttribute('data-status', 'neutral');
    expect(row.queryByRole('button')).not.toBeInTheDocument();

    // Its marks stay one click away, by the row or by the link of its title.
    await user.click(row.getByText('CP-A'));
    expect(router.push).toHaveBeenCalledWith('/classes/c1/grades?period=t1&evaluation=e1');
    expect(row.getByRole('link', { name: 'Dictée 4' })).toHaveAttribute(
      'href',
      '/classes/c1/grades?period=t1&evaluation=e1',
    );
  });

  it('invites to create the first one when the year has none, with the button that does it', async () => {
    fakeGradebook(school([]));
    const user = await openPage();

    const nothing = within(await screen.findByRole('status', { name: 'Aucune évaluation' }));
    await user.click(nothing.getByRole('button', { name: 'Créer une évaluation' }));

    expect(await dialog().findByLabelText(/Titre/)).toBeInTheDocument();
  });

  it('offers nothing to create when the choices made find nothing, or to who only reads', async () => {
    fakeGradebook(school([]));
    const user = await openPage();
    await user.selectOptions(screen.getByLabelText('Classe'), 'c2');

    expect(await screen.findByText('Aucune évaluation ne correspond à ces choix.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Créer une évaluation' })).not.toBeInTheDocument();
  });

  it('lets the office staff read only', async () => {
    signIn('STAFF');
    fakeGradebook(school([dictation()]));
    await openPage();

    const row = within(await screen.findByRole('row', { name: /Dictée 4/ }));
    expect(row.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nouvelle évaluation/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Créer une évaluation' })).not.toBeInTheDocument();
  });
});

describe('a new evaluation', () => {
  async function openForm() {
    const user = await openPage();
    await user.click(screen.getByRole('button', { name: /Nouvelle évaluation/ }));
    await dialog().findByLabelText(/Titre/);
    return user;
  }

  it('goes in the term that runs today, in the year of its class', async () => {
    const { sent } = fakeGradebook(school([]), {
      'POST /api/evaluations': accepts({ id: 'e9' }),
    });
    const user = await openForm();
    await user.selectOptions(dialog().getByLabelText(/Classe/), 'c1');

    const term = dialog().getByLabelText<HTMLSelectElement>(/Période/);
    expect([...term.options].map(({ text, disabled }) => [text, disabled])).toEqual([
      ['Trimestre 1 (clôturée)', true],
      ['Trimestre 2', false],
      ['Trimestre 3', false],
    ]);
    expect(term).toHaveValue('t2');

    await user.selectOptions(dialog().getByLabelText(/Matière/), 'm');
    await user.type(dialog().getByLabelText(/Titre/), 'Tables de 7');
    await user.clear(dialog().getByLabelText(/Barème/));
    await user.type(dialog().getByLabelText(/Barème/), '7,5');
    await user.click(dialog().getByRole('button', { name: 'Créer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/api/evaluations',
        body: {
          classId: 'c1',
          subjectId: 'm',
          gradePeriodId: 't2',
          title: 'Tables de 7',
          date: '2027-02-10',
          maxScore: 7.5,
        },
      },
    ]);
  });

  it('warns about a date outside the term, without forbidding it', async () => {
    fakeGradebook(school([]));
    const user = await openForm();
    await user.selectOptions(dialog().getByLabelText(/Classe/), 'c1');
    expect(dialog().queryByText(/en dehors/)).not.toBeInTheDocument();

    await user.selectOptions(dialog().getByLabelText(/Période/), 't3');

    expect(
      dialog().getByText('Cette date est en dehors de la période (05/04/2027 – 30/06/2027).'),
    ).toBeInTheDocument();
  });

  it('says what is missing instead of sending it', async () => {
    const { sent } = fakeGradebook(school([]));
    const user = await openForm();

    await user.clear(dialog().getByLabelText(/Barème/));
    await user.click(dialog().getByRole('button', { name: 'Créer' }));

    await dialog().findAllByRole('alert');
    for (const label of [/Classe/, /Matière/, /Titre/, /Barème/]) {
      expect(dialog().getByLabelText(label)).toHaveAccessibleDescription(
        /Ce champ est obligatoire\.$/,
      );
    }
    expect(sent).toEqual([]);
  });
});

describe('correcting an evaluation', () => {
  async function openCorrection(evaluation: Evaluation) {
    const user = await openPage();
    await user.click(await screen.findByRole('button', { name: `Modifier : ${evaluation.title}` }));
    return user;
  }

  it('sends its title, its date and its scale, and nothing the API refuses', async () => {
    const { sent } = fakeGradebook(school([dictation()]), {
      'PATCH /api/evaluations/e1': accepts(dictation()),
    });
    const user = await openCorrection(dictation());
    const title = dialog().getByLabelText(/Titre/);
    const scale = dialog().getByLabelText(/Barème/);

    await user.clear(title);
    await user.type(title, 'Dictée 5');
    await user.clear(scale);
    await user.type(scale, '12,5');
    await user.click(dialog().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent.map(({ body }) => body)).toEqual([
      { title: 'Dictée 5', date: '2027-02-02', maxScore: 12.5 },
    ]);
  });

  it('keeps the scale once marks were given on it, and says why', async () => {
    fakeGradebook(school([dictation({ gradeCount: 24 })]));
    await openCorrection(dictation());

    const scale = dialog().getByLabelText(/Barème/);
    expect(scale).toHaveAttribute('readonly');
    expect(scale).toHaveAccessibleDescription(/24 notes sont déjà saisies/);
  });

  it('explains a refusal in words, not in codes', async () => {
    fakeGradebook(school([dictation()]), {
      'PATCH /api/evaluations/e1': refuses(409, 'EVALUATION_HAS_GRADES'),
    });
    const user = await openCorrection(dictation());

    await user.click(dialog().getByRole('button', { name: 'Enregistrer' }));

    expect(await dialog().findByRole('alert')).toHaveTextContent(
      'Des notes sont déjà saisies : le barème ne peut plus changer.',
    );
    expect(screen.queryByText(/EVALUATION_HAS_GRADES|\{/)).not.toBeInTheDocument();
  });
});

describe('deleting an evaluation', () => {
  it('says first how many marks go with it', async () => {
    const { sent } = fakeGradebook(school([dictation({ gradeCount: 24 })]), {
      'DELETE /api/evaluations/e1': accepts(),
    });
    const user = await openPage();
    await user.click(await screen.findByRole('button', { name: 'Supprimer : Dictée 4' }));

    expect(dialog().getByText(/Les 24 notes saisies seront supprimées/)).toBeInTheDocument();
    expect(sent).toEqual([]);

    await user.click(dialog().getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ method: 'DELETE', path: '/api/evaluations/e1' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
