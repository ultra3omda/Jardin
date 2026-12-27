import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { HomeworkSubmission, HomeworkWithSubmissions } from '@/lib/api/homework';
import HomeworkDetailPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const line = (
  studentId: string,
  studentName: string,
  rest: Partial<HomeworkSubmission> = {},
): HomeworkSubmission => ({
  id: '',
  studentId,
  studentName,
  inClass: true,
  status: 'PENDING',
  submittedAt: null,
  feedback: null,
  ...rest,
});

const AYA = line('s1', 'Aya Ben Ali');
const YASSINE = line('s2', 'Yassine Trabelsi', { status: 'SUBMITTED', feedback: 'Très bien' });

const answer = (submissions: HomeworkSubmission[]): HomeworkWithSubmissions => ({
  homework: {
    id: 'h1',
    classId: 'c1',
    className: 'CP A',
    title: 'Lecture',
    instructions: 'Lire la page 12.',
    dueDate: '2026-10-22T00:00:00.000Z',
    createdById: 'user-TEACHER',
    submissionCount: 1,
    submittedCount: 1,
    createdAt: '',
    updatedAt: '',
  },
  submissions,
});

type Recorded = Pick<HomeworkSubmission, 'studentId' | 'status' | 'feedback'>;

interface Classroom {
  lines?: HomeworkSubmission[];
  onRecord?: (said: Recorded, nth: number) => unknown;
}

/** What the API answers once this was recorded, from what it knew before. */
const withLine = (said: Recorded) =>
  answer(
    [AYA, YASSINE].map((known) =>
      known.studentId === said.studentId ? { ...known, ...said } : known,
    ),
  );

function openClassroom({ lines = [AYA, YASSINE], onRecord = withLine }: Classroom = {}) {
  const recorded: Recorded[] = [];
  fakeSchoolApi({
    '/api/homework/h1': () => answer(lines),
    '/api/homework/h1/submissions': (_url, init) => {
      recorded.push(JSON.parse(String(init?.body)) as Recorded);
      return onRecord(recorded.at(-1)!, recorded.length);
    },
  });
  renderScreen(<HomeworkDetailPage params={{ id: 'h1' }} />);
  return recorded;
}

const statusOf = (name: string) => screen.getByLabelText<HTMLSelectElement>(`Statut : ${name}`);
const commentFor = (name: string) =>
  screen.getByLabelText<HTMLInputElement>(`Commentaire pour ${name}`);
const rowOf = (name: string) => within(screen.getByRole('row', { name: new RegExp(name) }));

const typeComment = (name: string, value: string) =>
  fireEvent.change(commentFor(name), { target: { value } });

describe('Following what is handed in', () => {
  beforeEach(() => signIn('TEACHER'));
  afterEach(closeSchool);

  it('shows the homework, and where each pupil stands', async () => {
    openClassroom();

    // The homework is the page: its title is the one title of the page.
    expect(await screen.findByRole('heading', { level: 1, name: 'Lecture' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Tous les devoirs' }).getAttribute('href')).toBe(
      '/homework',
    );
    expect(screen.getByText(/jeudi 22 octobre 2026/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Suivi des rendus : 1 sur 2' })).toBeTruthy();
    expect(statusOf('Aya Ben Ali').value).toBe('PENDING');
    expect(commentFor('Yassine Trabelsi').value).toBe('Très bien');
  });

  it('records a status as it is chosen, without waiting for the pupil before', async () => {
    let finishFirst = (): void => undefined;
    const recorded = openClassroom({
      onRecord: (said, nth) => {
        // The answer about the first pupil comes last, and knows nothing of the second.
        if (nth > 1) return withLine(said);
        return new Promise((resolve) => {
          finishFirst = () => resolve(withLine(said));
        });
      },
    });
    await screen.findByLabelText('Statut : Aya Ben Ali');

    await userEvent.selectOptions(statusOf('Aya Ben Ali'), 'SUBMITTED');
    await userEvent.selectOptions(statusOf('Yassine Trabelsi'), 'LATE');
    await rowOf('Yassine').findByText('Enregistré');
    finishFirst();
    await rowOf('Aya').findByText('Enregistré');

    expect(recorded).toEqual([
      { studentId: 's1', status: 'SUBMITTED' },
      { studentId: 's2', status: 'LATE' },
    ]);
    expect(statusOf('Aya Ben Ali').value).toBe('SUBMITTED');
    expect(statusOf('Yassine Trabelsi').value).toBe('LATE');
    expect(screen.getByRole('heading', { name: 'Suivi des rendus : 2 sur 2' })).toBeTruthy();
  });

  it('says when a status is not saved, and shows the one that is', async () => {
    openClassroom({ onRecord: () => refuse(503) });
    await screen.findByLabelText('Statut : Aya Ben Ali');

    await userEvent.selectOptions(statusOf('Aya Ben Ali'), 'SUBMITTED');

    expect((await screen.findByRole('alert')).textContent).toContain(
      "« Rendu » n'est pas enregistré pour Aya Ben Ali.",
    );
    expect(statusOf('Aya Ben Ali').value).toBe('PENDING');
  });

  it('removes a comment that was emptied, and leaves the status alone', async () => {
    const recorded = openClassroom();
    await screen.findByLabelText('Statut : Aya Ben Ali');
    expect(screen.queryByRole('button', { name: /^Enregistrer/ })).toBeNull();

    typeComment('Yassine Trabelsi', '');
    await userEvent.click(
      screen.getByRole('button', { name: 'Enregistrer le commentaire pour Yassine Trabelsi' }),
    );

    await rowOf('Yassine').findByText('Enregistré');
    expect(recorded).toEqual([{ studentId: 's2', status: 'SUBMITTED', feedback: null }]);
  });

  it('keeps a comment being written while a status is recorded', async () => {
    const recorded = openClassroom();
    await screen.findByLabelText('Statut : Aya Ben Ali');

    typeComment('Aya Ben Ali', 'À revoir');
    await userEvent.selectOptions(statusOf('Aya Ben Ali'), 'LATE');
    await waitFor(() => expect(recorded).toEqual([{ studentId: 's1', status: 'LATE' }]));
    await waitFor(() => expect(statusOf('Aya Ben Ali').value).toBe('LATE'));
    expect(commentFor('Aya Ben Ali').value).toBe('À revoir');

    await userEvent.click(
      screen.getByRole('button', { name: 'Enregistrer le commentaire pour Aya Ben Ali' }),
    );
    await waitFor(() => expect(recorded).toHaveLength(2));
    expect(recorded[1]).toEqual({ studentId: 's1', status: 'LATE', feedback: 'À revoir' });
  });

  it('keeps a comment that is not saved, with the reason', async () => {
    openClassroom({ onRecord: () => refuse(503) });
    await screen.findByLabelText('Statut : Aya Ben Ali');

    typeComment('Aya Ben Ali', 'À revoir');
    await userEvent.click(
      screen.getByRole('button', { name: 'Enregistrer le commentaire pour Aya Ben Ali' }),
    );

    expect((await screen.findByRole('alert')).textContent).toContain(
      "Le commentaire n'est pas enregistré pour Aya Ben Ali.",
    );
    expect(commentFor('Aya Ben Ali').value).toBe('À revoir');
  });

  it('tells apart the pupils who left the class, and says when nobody is in it', async () => {
    openClassroom({ lines: [AYA, line('s3', 'Zied Mejri', { inClass: false })] });
    await screen.findByLabelText('Statut : Aya Ben Ali');
    expect(rowOf('Zied').getByText("N'est plus dans la classe")).toBeTruthy();
    expect(rowOf('Aya').queryByText("N'est plus dans la classe")).toBeNull();

    closeSchool();
    signIn('TEACHER');
    openClassroom({ lines: [] });
    expect(await screen.findByText('Aucun élève dans cette classe')).toBeTruthy();
  });

  it('can be asked for again when it could not be loaded', async () => {
    let isDown = true;
    fakeSchoolApi({ '/api/homework/h1': () => (isDown ? refuse(503) : answer([AYA])) });
    renderScreen(<HomeworkDetailPage params={{ id: 'h1' }} />);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Impossible de charger le devoir.',
    );

    isDown = false;
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('heading', { name: 'Lecture' })).toBeTruthy();
  });
});
