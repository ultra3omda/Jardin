import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import type { ClassCards, PupilCard } from '@/lib/api/bulletins';
import { accepts, fakeGradebook, gradebookTab, TERMS } from '@/lib/grades/__tests__/fake-gradebook';
import { BulletinClient } from '../bulletin-client';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const LINA = { id: 's1', firstName: 'Lina', lastName: 'Ben Ali', classroom: 'CP-A', classId: 'c1' };

const card = (studentId: string, lastName: string): PupilCard => ({
  studentId,
  firstName: 'Lina',
  lastName,
  leftClass: false,
  status: 'READY',
  average: 13.2,
  issuedAverage: null,
  generatedAt: null,
});
const cards = (periodId = 't2'): ClassCards => ({
  classId: 'c1',
  className: 'CP-A',
  schoolYear: '2026-2027',
  periods: TERMS.filter(({ schoolYear }) => schoolYear === '2026-2027'),
  period: TERMS.find(({ id }) => id === periodId)!,
  canIssue: true,
  pupils: [card('s1', 'Ben Ali'), card('s2', 'Mansour')],
});
const school = {
  '/api/students/s1': (): unknown => LINA,
  '/api/bulletins': ({ searchParams }: URL) =>
    cards(searchParams.get('gradePeriodId') ?? undefined),
};
const open = () => {
  render(<BulletinClient studentId="s1" />, { wrapper: gradebookTab() });
  return userEvent.setup();
};

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe("the report card of a pupil, from the pupil's page", () => {
  it('shows this pupil alone, in the term that runs', async () => {
    const { requested } = fakeGradebook(school);
    const user = open();

    expect(await screen.findByRole('row', { name: /BEN ALI Lina/ })).toHaveTextContent('Prêt');
    expect(screen.getByRole('heading', { name: 'Bulletin de BEN ALI Lina' })).toBeInTheDocument();
    expect(screen.queryByText(/MANSOUR/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Publier les bulletins de CP-A' }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('Période')).toHaveValue('t2');

    await user.selectOptions(screen.getByLabelText('Période'), 't3');
    await waitFor(() =>
      expect(requested.at(-1)).toBe('/api/bulletins?classId=c1&gradePeriodId=t3'),
    );
  });

  it('issues the card of this pupil only', async () => {
    const { sent } = fakeGradebook(school, {
      'POST /api/bulletins/generate-class': accepts({ issued: 1, reissued: 0 }),
    });
    const user = open();

    await user.click(await screen.findByRole('button', { name: /^Publier/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publier' }));

    await waitFor(() =>
      expect(sent.map(({ body }) => body)).toEqual([
        { classId: 'c1', gradePeriodId: 't2', studentIds: ['s1'] },
      ]),
    );
  });

  it('says that a pupil without a class has none, instead of waiting', async () => {
    fakeGradebook({ '/api/students/s1': () => ({ ...LINA, classId: null, classroom: '' }) });
    open();

    expect(await screen.findByText("Cet élève n'est dans aucune classe")).toBeInTheDocument();
  });

  it('says why it cannot be read, in a sentence', async () => {
    fakeGradebook({ ...school, '/api/students/s1': () => refuse(503) });
    open();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de charger ce bulletin.',
    );
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });

  it('gives a parent the issued cards of this child only', async () => {
    signIn('PARENT');
    const issued = {
      gradePeriodId: 't1',
      gradePeriodName: 'Trimestre 1',
      schoolYear: '2026-2027',
      generatedAt: '2026-12-19T10:00:00.000Z',
    };
    const { requested } = fakeGradebook({
      '/api/bulletins/my-children': () => [
        { studentId: 's1', studentName: 'Lina Ben Ali', className: 'CP-A', bulletins: [issued] },
        { studentId: 's7', studentName: 'Yanis Ben Ali', className: 'CE1', bulletins: [] },
      ],
    });
    open();

    expect(await screen.findByRole('heading', { name: 'Lina Ben Ali' })).toBeInTheDocument();
    expect(screen.queryByText('Yanis Ben Ali')).not.toBeInTheDocument();
    expect(requested).toEqual(['/api/bulletins/my-children']);
  });
});
