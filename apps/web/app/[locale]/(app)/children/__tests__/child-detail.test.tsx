import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { ChildDetail } from '../[id]/child-detail';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const child = (id: string, firstName: string) => ({
  id,
  firstName,
  lastName: 'Gharbi',
  classId: 'c1',
  className: 'CP-A',
  classLevel: 'CP',
  photoUrl: null,
});
const gradesOf = (studentId: string, firstName: string, subjectName: string) => ({
  studentId,
  childName: `${firstName} Gharbi`,
  className: 'CP-A',
  period: { id: 't1', name: 'Trimestre 1', schoolYear: '2026-2027' },
  subjects: [
    {
      subjectId: subjectName,
      subjectName,
      subjectEmoji: null,
      grade: 14.5,
      outOf: 20,
      coefficient: 1,
    },
  ],
  average: 14.5,
});
const attendanceOf = (studentId: string, date: string) => ({
  studentId,
  studentName: '',
  date,
  status: 'LATE',
  notes: null,
});

const FAMILY = {
  'GET /api/students/my-children': () => [child('lina', 'Lina'), child('adam', 'Adam')],
  'GET /api/evaluations/my-grades': () => [
    gradesOf('adam', 'Adam', 'Musique'),
    gradesOf('lina', 'Lina', 'Français'),
  ],
  'GET /api/attendance/my-children': () => ({
    items: [attendanceOf('adam', '2026-12-08'), attendanceOf('lina', '2026-12-07')],
    total: 2,
  }),
};

async function openChild(id = 'lina') {
  const user = userEvent.setup();
  render(<ChildDetail id={id} />, { wrapper: frenchTab() });
  await screen.findByRole('heading', { name: 'Lina Gharbi' });
  return user;
}

beforeEach(() => signIn('PARENT'));
afterEach(closeSchool);

describe('The page of a child, for their parents', () => {
  it('shows the marks and the attendance of that child only', async () => {
    fakeSchoolRoutes(FAMILY);
    const user = await openChild();

    await user.click(screen.getByRole('tab', { name: 'Notes' }));
    expect(await screen.findByText('Français')).toBeInTheDocument();
    expect(screen.queryByText('Musique')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Présences' }));
    expect(await screen.findByText('07/12/2026')).toBeInTheDocument();
    expect(screen.queryByText('08/12/2026')).not.toBeInTheDocument();
  });

  it('has one title, the name of the child, with their initials in the colour of the school', async () => {
    fakeSchoolRoutes(FAMILY);
    await openChild();

    const title = screen.getByRole('heading', { level: 1, name: 'Lina Gharbi' });
    expect(title).toHaveClass('font-display');
    expect(screen.getByText('LG')).toHaveClass('bg-primary/10', 'text-primary');
    expect(screen.getByText('CP-A')).toBeInTheDocument();
  });

  it('writes a mark in ink and a day of attendance with its shape and its word', async () => {
    fakeSchoolRoutes(FAMILY);
    const user = await openChild();

    await user.click(screen.getByRole('tab', { name: 'Notes' }));
    await screen.findByText('Français');
    for (const mark of screen.getAllByText('14,50/20')) {
      expect(mark).toHaveClass('text-foreground', 'tabular-nums');
    }

    await user.click(screen.getByRole('tab', { name: 'Présences' }));
    const late = (await screen.findByText('Retard')).closest('[data-status]');
    expect(late).toHaveAttribute('data-status', 'caution');
    expect(late?.querySelector('svg')).toHaveClass('lucide-clock');
  });

  it('leads to the other pages of the child by cards that open', async () => {
    fakeSchoolRoutes(FAMILY);
    await openChild();

    expect(screen.getByRole('link', { name: /Mes factures/ })).toHaveAttribute('href', '/payments');
    expect(screen.getByRole('link', { name: /Mes factures/ })).toHaveClass('min-h-16');
  });

  it('tells two children of the same name apart, and names the term of the marks', async () => {
    fakeSchoolRoutes({
      ...FAMILY,
      'GET /api/students/my-children': () => [child('lina', 'Lina'), child('other', 'Lina')],
      'GET /api/evaluations/my-grades': () => [
        gradesOf('other', 'Lina', 'Musique'),
        gradesOf('lina', 'Lina', 'Français'),
      ],
    });
    const user = await openChild();

    await user.click(screen.getByRole('tab', { name: 'Notes' }));

    expect(await screen.findByText('Français')).toBeInTheDocument();
    expect(screen.queryByText('Musique')).not.toBeInTheDocument();
    expect(screen.getByText('Trimestre 1 2026-2027')).toBeInTheDocument();
    expect(screen.getAllByText('14,50/20')).toHaveLength(2);
  });

  it('says nothing of marks in a kindergarten, which gives none', async () => {
    fakeSchoolRoutes(FAMILY);
    useAuthStore.setState({ tenant: { type: 'KINDERGARTEN' } as AuthTenant });
    await openChild();

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Infos',
      'Présences',
    ]);
  });

  it.each([
    ['PRIMARY_SCHOOL', ['/bulletins', '/payments']],
    ['KINDERGARTEN', ['/journal', '/activities', '/payments']],
    ['MIXED', ['/journal', '/activities', '/bulletins', '/payments']],
  ] as const)('leads to what a %s tells of a child', async (type, pages) => {
    fakeSchoolRoutes(FAMILY);
    useAuthStore.setState({ tenant: { type } as AuthTenant });
    await openChild();

    const [, ...links] = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(pages);
    expect(links.at(-1)).toHaveTextContent('Mes factures');
  });

  it('does not say that the child is unknown when the children could not be read', async () => {
    let isDown = true;
    fakeSchoolRoutes({
      ...FAMILY,
      'GET /api/students/my-children': () =>
        isDown ? refuseWith(503, 'DOWN') : [child('lina', 'Lina')],
    });
    const user = userEvent.setup();
    render(<ChildDetail id="lina" />, { wrapper: frenchTab() });

    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    expect(screen.queryByText(/introuvable/)).not.toBeInTheDocument();

    isDown = false;
    await user.click(retry);
    expect(await screen.findByRole('heading', { name: 'Lina Gharbi' })).toBeInTheDocument();
  });

  it('says that a child is unknown when they are not one of the family', async () => {
    fakeSchoolRoutes(FAMILY);
    render(<ChildDetail id="somebody" />, { wrapper: frenchTab() });

    expect(await screen.findByText('Enfant introuvable.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });

  it('does not say that there is no mark or no attendance when they could not be read', async () => {
    fakeSchoolRoutes({
      ...FAMILY,
      'GET /api/evaluations/my-grades': () => refuseWith(503, 'DOWN'),
      'GET /api/attendance/my-children': () => refuseWith(503, 'DOWN'),
    });
    const user = await openChild();

    await user.click(screen.getByRole('tab', { name: 'Notes' }));
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    expect(screen.queryByText(/Aucune note/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Présences' }));
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    expect(screen.queryByText(/Aucun relevé/)).not.toBeInTheDocument();
  });
});
