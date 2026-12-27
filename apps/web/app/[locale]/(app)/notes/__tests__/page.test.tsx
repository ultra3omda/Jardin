import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import type { ChildGrades } from '@/lib/api/evaluations';
import { fakeGradebook, gradebookTab, TERMS, todayIs } from '@/lib/grades/__tests__/fake-gradebook';
import NotesPage from '../page';

vi.mock('@/i18n/routing', () => ({
  Link: (props: React.ComponentProps<'a'>) => <a {...props} />,
}));

const MARKS = '/api/evaluations/my-grades';

const subject = (subjectName: string, grade: number | null, coefficient: number) => ({
  subjectId: subjectName,
  subjectName,
  grade,
  outOf: 20,
  coefficient,
});
const lina: ChildGrades = {
  studentId: 's1',
  childName: 'Lina Ben Ali',
  className: 'CP-A',
  period: { id: 't2', name: 'Trimestre 2', schoolYear: '2026-2027' },
  subjects: [subject('Arabe', 8, 5), subject('Dessin', 18, 1), subject('Calcul', null, 3)],
  average: 9.67,
};

const open = () => {
  render(<NotesPage />, { wrapper: gradebookTab() });
  return userEvent.setup();
};

beforeEach(() => {
  todayIs('2027-02-10');
  signIn('PARENT');
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('the marks a parent reads', () => {
  function family(children: unknown) {
    return fakeGradebook({
      [MARKS]: () => children,
      '/api/grade-periods': () => ({ items: TERMS, total: TERMS.length }),
    });
  }

  it('say which term they are from, and what each subject weighs', async () => {
    family([lina]);
    open();

    const child = within(await screen.findByRole('region', { name: 'Lina Ben Ali' }));
    expect(child.getByText('CP-A, Trimestre 2 2026-2027')).toBeInTheDocument();
    expect(child.getByText(/Moyenne générale/)).toHaveTextContent('9,67/20');
    expect(child.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Arabecoef. 58,00/20',
      'Dessincoef. 118,00/20',
      'Calculcoef. 3—',
    ]);
  });

  it('are written in ink, whatever they are worth: a low mark is not a red one', async () => {
    family([lina]);
    open();

    const child = within(await screen.findByRole('region', { name: 'Lina Ben Ali' }));
    for (const mark of ['8,00/20', '18,00/20', '9,67/20']) {
      expect(child.getByText(mark)).toHaveClass('text-foreground', 'tabular-nums');
      expect(child.getByText(mark).className).not.toMatch(/positive|caution|negative/);
    }
  });

  it('can be those of an earlier term, not of one that has not started', async () => {
    const { requested } = family([lina]);
    const user = open();
    const terms = await screen.findByLabelText('Période');
    await waitFor(() => expect(terms).toHaveValue('t2'));
    const offered = within(terms).getAllByRole<HTMLOptionElement>('option');
    expect(offered.map(({ value }) => value)).toEqual(['t1', 't2', 'old']);

    await user.selectOptions(terms, 't1');

    await waitFor(() => expect(requested.at(-1)).toBe(`${MARKS}?gradePeriodId=t1`));
  });

  it('are told apart from a term without any', async () => {
    family([
      lina,
      { ...lina, studentId: 's2', childName: 'Yanis Ben Ali', subjects: [], average: null },
    ]);
    open();

    const yanis = within(await screen.findByRole('region', { name: 'Yanis Ben Ali' }));
    expect(yanis.getByText('Aucune note dans cette période.')).toBeInTheDocument();
    expect(yanis.queryByText(/Moyenne/)).not.toBeInTheDocument();
  });

  it('wait for the school to create its terms', async () => {
    fakeGradebook({
      [MARKS]: () => [{ ...lina, period: null, subjects: [], average: null }],
      '/api/grade-periods': () => ({ items: [], total: 0 }),
    });
    open();

    expect(await screen.findByText(/pas encore créé les périodes/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Période')).not.toBeInTheDocument();
  });

  it('say so when no child is linked to the account', async () => {
    family([]);
    open();

    expect(await screen.findByText('Aucun enfant rattaché à votre compte')).toBeInTheDocument();
  });

  it('can be asked again after a failure', async () => {
    let isDown = true;
    fakeGradebook({
      [MARKS]: () => (isDown ? refuse(503) : [lina]),
      '/api/grade-periods': () => ({ items: TERMS, total: TERMS.length }),
    });
    const user = open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger les notes.');

    isDown = false;
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('region', { name: 'Lina Ben Ali' })).toBeInTheDocument();
  });
});

describe('the classes a teacher enters marks for', () => {
  const CP = { id: 'c1', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' };
  const OLD = { id: 'c-old', name: 'CP-B', level: 'CP', schoolYear: '2025-2026' };

  function teacherOf(...classes: unknown[]) {
    signIn('TEACHER');
    return fakeGradebook({ '/api/classes': () => ({ items: classes, total: classes.length }) });
  }

  it('are their own, for this school year', async () => {
    const { requested } = teacherOf(CP, OLD);
    const user = open();

    expect(await screen.findByRole('link', { name: /CP-A/ })).toHaveAttribute(
      'href',
      '/classes/c1/grades',
    );
    expect(screen.queryByRole('link', { name: /CP-B/ })).not.toBeInTheDocument();
    expect(requested).toEqual(['/api/classes?mine=true']);

    await user.selectOptions(screen.getByLabelText('Année scolaire'), '2025-2026');
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/classes/c-old/grades',
    ]);
  });

  it('are those of the last year when this one has none yet', async () => {
    teacherOf(OLD);
    open();

    expect(await screen.findByRole('link', { name: /CP-B/ })).toBeInTheDocument();
    expect(screen.queryByLabelText('Année scolaire')).not.toBeInTheDocument();
  });

  it('are given by the direction', async () => {
    teacherOf();
    open();

    expect(await screen.findByText(/La direction ne vous a pas encore confié/)).toBeInTheDocument();
  });
});
