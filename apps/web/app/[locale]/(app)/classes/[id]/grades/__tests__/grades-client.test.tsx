import { ofName } from '@ecole-saas/shared';
import { onlineManager } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import type { GradeSheet, SheetEvaluation } from '@/lib/api/evaluations';
import {
  accepts,
  fakeGradebook,
  gradebookTab,
  refuses,
  TERMS,
  todayIs,
} from '@/lib/grades/__tests__/fake-gradebook';
import { useUnsavedWork } from '@/lib/ui/unsaved-work';
import { GradesClient } from '../grades-client';

vi.mock('@/i18n/routing', () => ({
  Link: (props: React.ComponentProps<'a'>) => <a {...props} />,
}));

const GRID = '/api/evaluations/grid';
const PUT = 'PUT /api/evaluations/e1/grades';
const [T1, T2, T3] = TERMS;
const LINA = { id: 's1', firstName: 'Lina', lastName: 'Ben Ali', leftClass: false };
const ADAM = { id: 's2', firstName: 'Adam', lastName: 'Mansour', leftClass: false };
const SAMI = { id: 's3', firstName: 'Sami', lastName: 'Trabelsi', leftClass: true };

const DICTATION: SheetEvaluation = {
  id: 'e1',
  title: 'Dictée 4',
  date: '2027-02-02T00:00:00.000Z',
  maxScore: 20,
  subjectId: 'f',
  subjectName: 'Français',
  subjectEmoji: null,
  grades: [{ studentId: 's1', score: 14.5 }],
};
const OLDER: SheetEvaluation = {
  ...DICTATION,
  id: 'e0',
  title: 'Lecture',
  date: '2027-01-12T00:00:00.000Z',
  grades: [{ studentId: 's3', score: 9 }],
};

function sheet(overrides: Partial<GradeSheet> = {}): GradeSheet {
  return {
    classId: 'c1',
    className: 'CP-A',
    schoolYear: '2026-2027',
    periods: [T1, T2, T3],
    period: T2,
    canEdit: true,
    pupils: [LINA, ADAM, SAMI],
    evaluations: [OLDER, DICTATION],
    ...overrides,
  };
}

function open(props: { periodId?: string; evaluationId?: string } = {}) {
  render(<GradesClient classId="c1" {...props} />, { wrapper: gradebookTab() });
  return userEvent.setup();
}

const card = (title: string) => within(screen.getByRole('region', { name: new RegExp(title) }));
const cell = (name: string) => screen.findByLabelText(`Note ${ofName(name)}`);
/** What stands on the line of a pupil, in words. */
const line = (name: string) => screen.getByRole('row', { name: new RegExp(name) });

/** Types a mark and goes to the next cell, like a teacher does. */
async function mark(user: ReturnType<typeof userEvent.setup>, name: string, typed: string) {
  const field = await cell(name);
  await user.clear(field);
  if (typed) await user.type(field, typed);
  await user.tab();
}

/** Whether the browser would ask before closing the tab. */
function asksBeforeClosing(): boolean {
  return !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
}

beforeEach(() => {
  signIn('TEACHER');
  todayIs('2027-02-10');
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('the grade sheet of a class', () => {
  it('is read in one request, by class and not by the name of the class', async () => {
    const { requested } = fakeGradebook({ [GRID]: () => sheet() });
    open();

    expect(await cell('Lina BEN ALI')).toHaveValue('14,5');
    expect(await cell('Adam MANSOUR')).toHaveValue('');
    expect(screen.getByLabelText('Période')).toHaveValue('t2');
    expect(requested).toEqual([`${GRID}?classId=c1`]);
  });

  it('opens the latest evaluation, and the others on request', async () => {
    fakeGradebook({ [GRID]: () => sheet() });
    const user = open();
    await cell('Lina BEN ALI');

    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['Dictée 4', 'Lecture']);
    expect(card('Lecture').queryByRole('textbox')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Lecture' }));

    expect(card('Lecture').getByLabelText("Note d'Adam MANSOUR")).toHaveValue('');
  });

  it('opens the evaluation it was called for', async () => {
    const { requested } = fakeGradebook({ [GRID]: () => sheet() });
    open({ periodId: 't2', evaluationId: 'e0' });

    await cell('Adam MANSOUR');

    expect(screen.getByRole('button', { name: 'Lecture' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Dictée 4' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(requested).toEqual([`${GRID}?classId=c1&gradePeriodId=t2`]);
  });

  it('keeps a pupil who left where they have a mark, and nowhere else', async () => {
    fakeGradebook({ [GRID]: () => sheet() });
    open({ evaluationId: 'e0' });
    await cell('Sami TRABELSI');

    expect(line('TRABELSI Sami')).toHaveTextContent('A quitté la classe');
    await userEvent.click(screen.getByRole('button', { name: 'Dictée 4' }));
    expect(card('Dictée 4').queryByText(/TRABELSI/)).not.toBeInTheDocument();
  });

  it('shows the marks of a past class, whose pupils have all moved on', async () => {
    const pupils = [LINA, ADAM].map((pupil) => ({ ...pupil, leftClass: true }));
    fakeGradebook({ [GRID]: () => sheet({ pupils }) });
    open();

    expect(await cell('Lina BEN ALI')).toHaveValue('14,5');
    expect(screen.queryByText('A quitté la classe')).not.toBeInTheDocument();
  });

  it('shows a closed term without any field to type in', async () => {
    fakeGradebook({ [GRID]: () => sheet({ period: T1, canEdit: false }) });
    open({ periodId: 't1' });

    expect(await screen.findByText(/Cette période est clôturée/)).toBeInTheDocument();
    expect(line('BEN ALI Lina')).toHaveTextContent('14,5');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nouvelle évaluation/ })).not.toBeInTheDocument();
  });

  it('says that the marks could not be read, instead of showing empty cells', async () => {
    let isDown = true;
    fakeGradebook({ [GRID]: () => (isDown ? refuse(503) : sheet()) });
    const user = open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger les notes');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    isDown = false;
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await cell('Lina BEN ALI')).toHaveValue('14,5');
  });
});

describe('a mark that is typed', () => {
  it('is saved on leaving the cell, with a comma as well as with a dot', async () => {
    const { requested, sent } = fakeGradebook(
      { [GRID]: () => sheet() },
      { [PUT]: (body) => accepts(body)() },
    );
    const user = open();

    await mark(user, 'Adam MANSOUR', '12,5');

    await waitFor(() => expect(line('MANSOUR Adam')).toHaveTextContent('Enregistrée'));
    expect(sent.map(({ body }) => body)).toEqual([{ studentId: 's2', score: 12.5 }]);
    expect(await cell('Adam MANSOUR')).toHaveValue('12,5');
    expect(requested).toHaveLength(1);
    expect(asksBeforeClosing()).toBe(false);
  });

  it('goes down to the next pupil with the Enter key', async () => {
    const { sent } = fakeGradebook(
      { [GRID]: () => sheet({ evaluations: [{ ...DICTATION, grades: [] }] }) },
      { [PUT]: (body) => accepts(body)() },
    );
    const user = open();

    await user.type(await cell('Lina BEN ALI'), '11{Enter}13{Enter}');

    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent.map(({ body }) => body)).toEqual([
      { studentId: 's1', score: 11 },
      { studentId: 's2', score: 13 },
    ]);
  });

  it.each([
    ['155', /la note va de 0 à 20/],
    ['abs', /tapez un nombre/],
  ])('stays in sight when it cannot be a mark: %s', async (typed, reason) => {
    const { sent } = fakeGradebook({ [GRID]: () => sheet() });
    const user = open();

    await mark(user, 'Lina BEN ALI', typed);

    const field = await cell('Lina BEN ALI');
    expect(field).toHaveValue(typed);
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription(reason);
    expect(screen.getByText("1 note n'est pas enregistrée.")).toHaveAttribute('role', 'status');
    expect(asksBeforeClosing()).toBe(true);
    expect(sent).toEqual([]);
  });

  it.each([
    [403, 'NOT_ASSIGNED_TO_CLASS', "Vous n'êtes pas affecté à cette classe."],
    [429, 'ThrottlerException', 'Trop de demandes en peu de temps.'],
  ])('keeps its %i next to the pupil while the others are saved', async (status, code, reason) => {
    let isRefused = true;
    const { sent } = fakeGradebook(
      { [GRID]: () => sheet() },
      {
        [PUT]: (body: { studentId: string }) =>
          body.studentId === 's1' && isRefused ? refuses(status, code)() : accepts(body)(),
      },
    );
    const user = open();
    await mark(user, 'Lina BEN ALI', '16');
    await mark(user, 'Adam MANSOUR', '9');
    await waitFor(() => expect(line('MANSOUR Adam')).toHaveTextContent('Enregistrée'));

    expect(line('BEN ALI Lina')).toHaveTextContent(`Non enregistrée. ${reason}`);
    expect(await cell('Lina BEN ALI')).toHaveValue('16');
    expect(sent).toHaveLength(2);

    isRefused = false;
    await user.click(within(line('BEN ALI Lina')).getByRole('button', { name: /Réessayer/ }));

    await waitFor(() => expect(line('BEN ALI Lina')).toHaveTextContent('Enregistrée'));
    expect(screen.queryByText(/pas enregistrée/)).not.toBeInTheDocument();
  });

  it('is sent again by itself when the server did not answer', async () => {
    const answers = [refuses(503, 'UNAVAILABLE'), accepts({ studentId: 's2', score: 9 })];
    const { sent } = fakeGradebook({ [GRID]: () => sheet() }, { [PUT]: () => answers.shift()!() });
    const user = open();

    await mark(user, 'Adam MANSOUR', '9');

    await waitFor(() => expect(line('MANSOUR Adam')).toHaveTextContent('Enregistrée'));
    expect(sent).toHaveLength(2);
  });

  it('makes whoever leaves wait while it is being saved, and asks them otherwise', async () => {
    let answer: () => void = () => undefined;
    const pending = new Promise<void>((resolve) => (answer = resolve));
    const unsaved = () => [...useUnsavedWork.getState().holders.values()];
    fakeGradebook(
      { [GRID]: () => sheet() },
      {
        [PUT]: async (body) => {
          await pending;
          return accepts(body)();
        },
      },
    );
    const user = open();

    await user.type(await cell('Adam MANSOUR'), '9');
    expect(unsaved()).toEqual(['typed']);
    await user.tab();
    await waitFor(() => expect(unsaved()).toEqual(['saving']));

    answer();
    await waitFor(() => expect(unsaved()).toEqual([]));
  });

  it('waits for the connection, then leaves by itself', async () => {
    const { sent } = fakeGradebook({ [GRID]: () => sheet() }, { [PUT]: (body) => accepts(body)() });
    const user = open();
    await cell('Adam MANSOUR');
    act(() => onlineManager.setOnline(false));

    await mark(user, 'Adam MANSOUR', '9');
    expect(line('MANSOUR Adam')).toHaveTextContent('En attente de connexion…');
    expect([...useUnsavedWork.getState().holders.values()]).toEqual(['typed']);
    expect(sent).toEqual([]);

    act(() => onlineManager.setOnline(true));
    await waitFor(() => expect(line('MANSOUR Adam')).toHaveTextContent('Enregistrée'));
    expect(sent).toHaveLength(1);
  });

  it('leaves after the previous one when it is changed at once', async () => {
    let answerFirst: () => void = () => undefined;
    const first = new Promise<void>((resolve) => (answerFirst = resolve));
    const { sent } = fakeGradebook(
      { [GRID]: () => sheet() },
      {
        [PUT]: async (body: { score: number }) => {
          if (body.score === 8) await first;
          return accepts(body)();
        },
      },
    );
    const user = open();
    await mark(user, 'Adam MANSOUR', '8');
    await mark(user, 'Adam MANSOUR', '18');
    expect(sent).toHaveLength(1);

    await act(async () => answerFirst());

    await waitFor(() => expect(sent).toHaveLength(2));
    await waitFor(() => expect(line('MANSOUR Adam')).toHaveTextContent('Enregistrée'));
    expect(await cell('Adam MANSOUR')).toHaveValue('18');
  });

  it('is not wiped by a reading of the sheet while it is being typed', async () => {
    let reads = 0;
    fakeGradebook({ [GRID]: () => (reads++, sheet()) });
    const user = open();
    await user.type(await cell('Adam MANSOUR'), '1');

    vi.setSystemTime(Date.now() + 60_000);
    act(() => void window.dispatchEvent(new Event('visibilitychange')));

    await waitFor(() => expect(reads).toBe(2));
    expect(await cell('Adam MANSOUR')).toHaveValue('1');
  });
});

describe('a mark that is cleared', () => {
  const DELETE = 'DELETE /api/evaluations/e1/grades/s1';

  it('comes back when it is not confirmed', async () => {
    const { sent } = fakeGradebook({ [GRID]: () => sheet() });
    const user = open();

    await mark(user, 'Lina BEN ALI', '');
    const question = within(screen.getByRole('dialog'));
    expect(question.getByText(/14,5/)).toBeInTheDocument();
    await user.click(question.getByRole('button', { name: 'Annuler' }));

    expect(await cell('Lina BEN ALI')).toHaveValue('14,5');
    expect(sent).toEqual([]);
  });

  it.each([
    ['removed', accepts()],
    ['already removed from elsewhere', refuses(404, 'GRADE_NOT_FOUND')],
  ])('is removed once confirmed: %s', async (_, answer) => {
    const { sent } = fakeGradebook({ [GRID]: () => sheet() }, { [DELETE]: answer });
    const user = open();

    await mark(user, 'Lina BEN ALI', '');
    await user.click(screen.getByRole('button', { name: 'Supprimer la note' }));

    await waitFor(() => expect(line('BEN ALI Lina')).toHaveTextContent('Supprimée'));
    expect(await cell('Lina BEN ALI')).toHaveValue('');
    expect(sent.map(({ method }) => method)).toEqual(['DELETE']);
  });

  it('asks nothing for a cell that was already empty', async () => {
    const { sent } = fakeGradebook({ [GRID]: () => sheet() });
    const user = open();

    await mark(user, 'Adam MANSOUR', '');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sent).toEqual([]);
  });
});

describe('changing the term', () => {
  it('leaves the list of terms in place, with the focus, while the marks are read', async () => {
    let answer: (value: unknown) => void = () => undefined;
    const slow = new Promise((resolve) => (answer = resolve));
    fakeGradebook({
      [GRID]: ({ searchParams }) => (searchParams.get('gradePeriodId') === 't3' ? slow : sheet()),
    });
    const user = open();
    await cell('Lina BEN ALI');
    const terms = screen.getByLabelText('Période');

    await user.selectOptions(terms, 't3');

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(terms).toHaveFocus();
    expect(terms).toHaveValue('t3');
    await act(async () => answer(sheet({ period: T3, evaluations: [] })));
    expect(await screen.findByText('Aucune évaluation dans cette période')).toBeInTheDocument();
    expect(terms).toHaveFocus();
  });

  it('asks first while a mark is not saved', async () => {
    const { requested } = fakeGradebook({ [GRID]: () => sheet() });
    const user = open();
    await mark(user, 'Adam MANSOUR', '155');

    await user.selectOptions(screen.getByLabelText('Période'), 't3');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Rester' }));

    expect(await cell('Adam MANSOUR')).toHaveValue('155');
    expect(screen.getByLabelText('Période')).toHaveValue('t2');
    expect(requested).toHaveLength(1);

    await user.selectOptions(screen.getByLabelText('Période'), 't3');
    await user.click(screen.getByRole('button', { name: 'Changer de période' }));

    await waitFor(() => expect(requested.at(-1)).toBe(`${GRID}?classId=c1&gradePeriodId=t3`));
  });
});

describe('a new evaluation of the sheet', () => {
  it('is created for this class in the term on screen, then opened', async () => {
    const created = { ...DICTATION, id: 'e9', title: 'Conjugaison', grades: [] };
    let evaluations = [OLDER, DICTATION];
    const { sent } = fakeGradebook(
      {
        [GRID]: () => sheet({ evaluations }),
        '/api/subjects': () => ({ items: [{ id: 'f', name: 'Français', emoji: null }], total: 1 }),
        '/api/grade-periods': () => ({ items: TERMS, total: TERMS.length }),
      },
      {
        'POST /api/evaluations': () => {
          evaluations = [created, ...evaluations];
          return accepts({ id: 'e9' })();
        },
      },
    );
    const user = open();
    await mark(user, 'Adam MANSOUR', '155');

    await user.click(screen.getByRole('button', { name: /Nouvelle évaluation/ }));
    const form = within(screen.getByRole('dialog'));
    await user.type(await form.findByLabelText(/Titre/), 'Conjugaison');
    expect(form.queryByLabelText(/Classe/)).not.toBeInTheDocument();
    await user.selectOptions(form.getByLabelText(/Matière/), 'f');
    await user.click(form.getByRole('button', { name: 'Créer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent[0].body).toMatchObject({ classId: 'c1', gradePeriodId: 't2', maxScore: 20 });
    expect(card('Conjugaison').getByLabelText('Note de Lina BEN ALI')).toHaveValue('');
    // What was being typed in another evaluation is still there.
    expect(card('Dictée 4').getByLabelText("Note d'Adam MANSOUR")).toHaveValue('155');
  });
});

describe('a term without any evaluation', () => {
  const lists = {
    '/api/subjects': () => ({ items: [{ id: 'f', name: 'Français', emoji: null }], total: 1 }),
    '/api/grade-periods': () => ({ items: TERMS, total: TERMS.length }),
  };

  it('invites to create the first one, with the button that does it', async () => {
    fakeGradebook({ [GRID]: () => sheet({ evaluations: [] }), ...lists });
    const user = open();

    const nothing = within(
      await screen.findByRole('status', { name: 'Aucune évaluation dans cette période' }),
    );
    await user.click(nothing.getByRole('button', { name: 'Créer une évaluation' }));

    expect(await within(screen.getByRole('dialog')).findByLabelText(/Titre/)).toBeInTheDocument();
  });

  it('offers nothing to create to somebody who only reads', async () => {
    fakeGradebook({ [GRID]: () => sheet({ evaluations: [], canEdit: false }) });
    open();

    await screen.findByText('Aucune évaluation dans cette période');
    expect(screen.queryByRole('button', { name: /évaluation/ })).not.toBeInTheDocument();
  });
});

describe('the look of the sheet', () => {
  it('writes a mark that can only be read in ink, figures lined up', async () => {
    fakeGradebook({ [GRID]: () => sheet({ canEdit: false }) });
    open({ evaluationId: 'e1' });

    const mark = within(await screen.findByRole('row', { name: /BEN ALI Lina/ })).getByText('14,5');
    expect(mark).toHaveClass('text-foreground', 'tabular-nums');
  });

  it('gives each mark a field 44 pixels high, its figures ending on one line', async () => {
    fakeGradebook({ [GRID]: () => sheet() });
    open();

    expect(await cell('Lina BEN ALI')).toHaveClass('h-11', 'text-end', 'tabular-nums');
  });
});
