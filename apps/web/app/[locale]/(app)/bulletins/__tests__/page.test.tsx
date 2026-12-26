import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import type { ClassCards, PupilCard } from '@/lib/api/bulletins';
import type { UserRole } from '@/lib/auth/types';
import {
  accepts,
  fakeGradebook,
  gradebookTab,
  refuses,
  TERMS,
  todayIs,
} from '@/lib/grades/__tests__/fake-gradebook';
import BulletinsPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const CLASSES = [
  { id: 'c1', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c2', name: 'CP-B', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c-old', name: 'CP-A', level: 'CP', schoolYear: '2025-2026' },
];
const ISSUE = 'POST /api/bulletins/generate-class';

function card(studentId: string, lastName: string, given: Partial<PupilCard>): PupilCard {
  return {
    studentId,
    firstName: 'Lina',
    lastName,
    leftClass: false,
    status: 'READY',
    average: 13.2,
    issuedAverage: null,
    generatedAt: null,
    ...given,
  };
}
const GENERATED = { issuedAverage: 13.2, generatedAt: '2027-03-19T23:30:00.000Z' };
const PUPILS = [
  card('s1', 'Ben Ali', { status: 'ISSUED', ...GENERATED }),
  card('s2', 'Mansour', {}),
  card('s3', 'Trabelsi', { status: 'OUTDATED', ...GENERATED, issuedAverage: 12.5 }),
  card('s4', 'Zouari', { status: 'NO_GRADES', average: null }),
];

function cards(classId: string, pupils: PupilCard[], canIssue: boolean): ClassCards {
  const { name, schoolYear } = CLASSES.find(({ id }) => id === classId)!;
  const periods = TERMS.filter((term) => term.schoolYear === schoolYear);
  return { classId, className: name, schoolYear, periods, period: periods[1], canIssue, pupils };
}

function school(canIssue = true, pupils = PUPILS) {
  return {
    '/api/classes': () => ({ items: CLASSES, total: CLASSES.length }),
    '/api/grade-periods': () => ({ items: TERMS, total: TERMS.length }),
    '/api/bulletins': ({ searchParams }: URL): unknown =>
      cards(searchParams.get('classId')!, pupils, canIssue),
  };
}

async function openClass(id = 'c1') {
  const user = userEvent.setup();
  render(<BulletinsPage />, { wrapper: gradebookTab() });
  await waitFor(() => expect(screen.getAllByRole('option', { name: 'CP-A' })).toHaveLength(2));
  await user.selectOptions(screen.getByLabelText('Classe'), id);
  return user;
}

const rowOf = async (name: string) =>
  within(await screen.findByRole('row', { name: new RegExp(name) }));
const buttonsOf = async (name: string) =>
  (await rowOf(name)).queryAllByRole('button').map((button) => button.textContent);
const statuses = (requested: string[]) =>
  requested.filter((path) => path.startsWith('/api/bulletins'));

const saved: string[] = [];
beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  saved.length = 0;
  URL.createObjectURL = () => 'blob:pdf';
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the report cards of a class', () => {
  it('are asked in one request, for the term that runs', async () => {
    const { requested } = fakeGradebook(school());
    const user = await openClass();
    await rowOf('BEN ALI');
    expect(statuses(requested)).toEqual(['/api/bulletins?classId=c1']);
    expect(screen.getByLabelText('Période')).toHaveValue('t2');

    await user.selectOptions(screen.getByLabelText('Période'), 't3');
    await user.selectOptions(screen.getByLabelText('Classe'), 'c2');

    // The next class is shown for the same term.
    await waitFor(() =>
      expect(statuses(requested).at(-1)).toBe('/api/bulletins?classId=c2&gradePeriodId=t3'),
    );
    await user.selectOptions(screen.getByLabelText('Classe'), 'c-old');
    await waitFor(() => expect(statuses(requested).at(-1)).toBe('/api/bulletins?classId=c-old'));
  });

  it('tell where each of them stands', async () => {
    fakeGradebook(school());
    await openClass();

    const row = async (name: string) => screen.findByRole('row', { name: new RegExp(name) });
    // 23:30 in London, already the next day in Tunis.
    expect(await row('BEN ALI')).toHaveTextContent('13,20Publié20/03/2027');
    expect(await row('MANSOUR')).toHaveTextContent('13,20Prêt');
    expect(await row('TRABELSI')).toHaveTextContent(
      'À refaire20/03/2027Notes modifiées depuis : ce bulletin indique 12,50',
    );
    expect(await row('ZOUARI')).toHaveTextContent('—Sans note');
  });

  it('tell an issued card from one to issue again: a shape and a word for each state', async () => {
    fakeGradebook(school());
    await openClass();

    const meaningOf = async (name: string, word: string) =>
      (await rowOf(name)).getByText(word).getAttribute('data-status');
    expect(await meaningOf('BEN ALI', 'Publié')).toBe('positive');
    expect(await meaningOf('MANSOUR', 'Prêt')).toBe('info');
    expect(await meaningOf('TRABELSI', 'À refaire')).toBe('caution');
    expect(await meaningOf('ZOUARI', 'Sans note')).toBe('neutral');
  });

  it('write an average in ink, whatever it is worth', async () => {
    fakeGradebook(school(true, [card('s5', 'Gharbi', { average: 4.5 })]));
    await openClass();

    const low = (await rowOf('GHARBI')).getByRole('cell', { name: '4,50' });
    expect(low).toHaveClass('text-foreground', 'tabular-nums', 'text-end');
    expect(low.className).not.toMatch(/negative|caution|positive/);
  });

  it.each<[UserRole, string[][]]>([
    [
      'SCHOOL_ADMIN',
      [['Télécharger'], ['Aperçu', 'Publier'], ['Télécharger', 'Publier à nouveau']],
    ],
    ['TEACHER', [['Télécharger'], ['Aperçu'], ['Télécharger']]],
    ['STAFF', [['Télécharger'], [], ['Télécharger']]],
  ])('offer to %s what the API lets them do', async (role, [issued, ready, outdated]) => {
    signIn(role);
    fakeGradebook(school(role === 'SCHOOL_ADMIN'));
    await openClass();

    expect(await buttonsOf('BEN ALI')).toEqual(issued);
    expect(await buttonsOf('MANSOUR')).toEqual(ready);
    expect(await buttonsOf('TRABELSI')).toEqual(outdated);
    expect(await buttonsOf('ZOUARI')).toEqual([]);
    expect(screen.queryAllByRole('button', { name: 'Publier les bulletins de CP-A' })).toHaveLength(
      role === 'SCHOOL_ADMIN' ? 1 : 0,
    );
    expect(screen.getByRole('button', { name: 'Tout télécharger' })).toBeInTheDocument();
  });

  it('wait for a class to be chosen', async () => {
    const { requested } = fakeGradebook(school());
    render(<BulletinsPage />, { wrapper: gradebookTab() });

    expect(await screen.findByRole('status', { name: 'Choisissez une classe' })).toBeVisible();
    expect(statuses(requested)).toEqual([]);
  });

  it('are those of the only class a teacher has this year at once', async () => {
    todayIs('2027-02-10');
    signIn('TEACHER');
    fakeGradebook({
      ...school(false),
      '/api/classes': () => ({ items: [CLASSES[0], CLASSES[2]], total: 2 }),
    });
    render(<BulletinsPage />, { wrapper: gradebookTab() });

    await rowOf('BEN ALI');
    expect(screen.getByLabelText('Classe')).toHaveValue('c1');
  });

  it('do not mix with a late answer about the class that was left', async () => {
    let answerForCpA: (value: unknown) => void = () => undefined;
    const slow = new Promise((resolve) => (answerForCpA = resolve));
    const reads = school();
    fakeGradebook({
      ...reads,
      '/api/bulletins': (url: URL) =>
        url.searchParams.get('classId') === 'c1'
          ? slow
          : cards('c2', [card('s9', 'Karoui', {})], true),
    });
    const user = await openClass();
    await user.selectOptions(screen.getByLabelText('Classe'), 'c2');
    await rowOf('KAROUI');

    await act(async () => answerForCpA(cards('c1', PUPILS, true)));

    await rowOf('KAROUI');
    expect(screen.queryByText(/BEN ALI/)).not.toBeInTheDocument();
  });

  it('say so when they cannot be loaded, and recover on retry', async () => {
    let isDown = true;
    const reads = school();
    fakeGradebook({
      ...reads,
      '/api/bulletins': (url: URL) => (isDown ? refuse(503) : reads['/api/bulletins'](url)),
    });
    const user = await openClass();
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger');

    isDown = false;
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    await rowOf('BEN ALI');
  });
});

describe('issuing report cards', () => {
  it('has one word for it: the chip, the buttons and the page say « publier »', async () => {
    fakeGradebook(school());
    await openClass();

    await screen.findByRole('button', { name: 'Publier les bulletins de CP-A' });

    expect(screen.getAllByText('Publié').length).toBeGreaterThan(0);
    expect(document.body).not.toHaveTextContent(/g[ée]n[ée]r/i);
  });

  it('issues all those that are missing in one request, and opens nothing', async () => {
    const openTab = vi.spyOn(window, 'open').mockReturnValue(null);
    const { requested, sent } = fakeGradebook(school(), {
      [ISSUE]: accepts({ issued: 1, reissued: 0, unchanged: 0, skipped: [] }),
    });
    const user = await openClass();

    await user.click(await screen.findByRole('button', { name: 'Publier les bulletins de CP-A' }));
    const question = within(screen.getByRole('dialog'));
    expect(question.getByText(/visible par sa famille/)).toBeInTheDocument();
    await user.click(question.getByRole('button', { name: 'Publier' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent.map(({ body }) => body)).toEqual([{ classId: 'c1', gradePeriodId: 't2' }]);
    expect(statuses(requested)).toHaveLength(2);
    expect(openTab).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
  });

  it('replaces a card only for the pupil it is asked for, once confirmed', async () => {
    const { sent } = fakeGradebook(school(), {
      [ISSUE]: accepts({ issued: 0, reissued: 1, unchanged: 0, skipped: [] }),
    });
    const user = await openClass();

    await user.click((await rowOf('TRABELSI')).getByRole('button', { name: /à nouveau/ }));
    const question = within(screen.getByRole('dialog'));
    expect(question.getByText(/12,50.*13,20/)).toBeInTheDocument();
    expect(sent).toEqual([]);
    await user.click(question.getByRole('button', { name: 'Remplacer le bulletin' }));

    await waitFor(() =>
      expect(sent.map(({ body }) => body)).toEqual([
        { classId: 'c1', gradePeriodId: 't2', studentIds: ['s3'] },
      ]),
    );
  });

  it('says why it failed', async () => {
    fakeGradebook(school(), { [ISSUE]: refuses(400, 'NO_GRADES_IN_PERIOD') });
    const user = await openClass();

    await user.click((await rowOf('MANSOUR')).getByRole('button', { name: /^Publier/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publier' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Cet élève n'a aucune note dans cette période",
    );
  });
});

describe('reading a report card', () => {
  it('saves it as a file named after the pupil and the term', async () => {
    const openTab = vi.spyOn(window, 'open').mockReturnValue(null);
    const { requested } = fakeGradebook({
      ...school(),
      '/api/bulletins/s1/t2/pdf': () => 'pdf',
      '/api/bulletins/s2/t2/pdf': () => 'pdf',
      '/api/bulletins/class-pdf': () => 'pdf',
    });
    const user = await openClass();

    await user.click((await rowOf('BEN ALI')).getByRole('button', { name: /Télécharger/ }));
    await waitFor(() => expect(saved).toHaveLength(1));
    await user.click((await rowOf('MANSOUR')).getByRole('button', { name: /Aperçu/ }));
    await waitFor(() => expect(saved).toHaveLength(2));
    await user.click(screen.getByRole('button', { name: 'Tout télécharger' }));
    await waitFor(() => expect(saved).toHaveLength(3));

    expect(saved).toEqual([
      'Bulletin BEN ALI Lina - Trimestre 2 2026-2027.pdf',
      'Aperçu MANSOUR Lina - Trimestre 2 2026-2027.pdf',
      'Bulletins CP-A - Trimestre 2 2026-2027.pdf',
    ]);
    expect(requested.at(-1)).toBe('/api/bulletins/class-pdf?classId=c1&gradePeriodId=t2');
    expect(openTab).not.toHaveBeenCalled();
  });
});

describe('a report card that takes time to be made', () => {
  it('turns its button until the file is saved, and asks for nothing else meanwhile', async () => {
    let arrive: (file: unknown) => void = () => undefined;
    fakeGradebook({
      ...school(),
      '/api/bulletins/s1/t2/pdf': () => new Promise((resolve) => (arrive = resolve)),
    });
    const user = await openClass();
    const download = (await rowOf('BEN ALI')).getByRole('button', { name: /Télécharger/ });

    await user.click(download);

    await waitFor(() => expect(download).toHaveAttribute('aria-busy', 'true'));
    // It keeps its name and its place: only the others are switched off.
    expect(download).toHaveTextContent('Télécharger');
    expect(download).toBeEnabled();
    expect((await rowOf('MANSOUR')).getByRole('button', { name: /Aperçu/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Tout télécharger' })).toBeDisabled();

    await act(async () => arrive('pdf'));

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(download).not.toHaveAttribute('aria-busy');
    expect(screen.getByRole('button', { name: 'Tout télécharger' })).toBeEnabled();
  });
});

describe('for a parent', () => {
  const LINA = { studentId: 's1', studentName: 'Lina Ben Ali', className: 'CP-A' };
  const issued = {
    gradePeriodId: 't1',
    gradePeriodName: 'Trimestre 1',
    schoolYear: '2026-2027',
    generatedAt: '2026-12-19T10:00:00.000Z',
  };

  it('lists the cards the school has issued, and nothing about classes', async () => {
    signIn('PARENT');
    const { requested } = fakeGradebook({
      '/api/bulletins/my-children': () => [{ ...LINA, bulletins: [issued] }],
      '/api/bulletins/s1/t1/pdf': () => 'pdf',
    });
    const user = userEvent.setup();
    render(<BulletinsPage />, { wrapper: gradebookTab() });

    expect(await screen.findByRole('heading', { name: 'Lina Ben Ali' })).toBeInTheDocument();
    expect(screen.getByText('Trimestre 1 2026-2027')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Télécharger/ }));

    await waitFor(() =>
      expect(saved).toEqual(['Bulletin Lina Ben Ali - Trimestre 1 2026-2027.pdf']),
    );
    expect(requested).toEqual(['/api/bulletins/my-children', '/api/bulletins/s1/t1/pdf']);
  });

  it('says that a card is not available yet, without offering it', async () => {
    signIn('PARENT');
    fakeGradebook({ '/api/bulletins/my-children': () => [{ ...LINA, bulletins: [] }] });
    render(<BulletinsPage />, { wrapper: gradebookTab() });

    expect(await screen.findByText(/Pas encore disponible/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
