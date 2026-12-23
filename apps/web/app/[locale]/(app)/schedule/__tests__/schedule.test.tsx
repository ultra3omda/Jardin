import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { aClassPage, aLesson, RIM } from '../../classes/__tests__/a-class';
import SchedulePage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const CLASSES = [
  aClassPage({ id: 'next', name: 'CE1-A', schoolYear: '2027-2028' }),
  aClassPage({ id: 'c1', name: 'CP-A' }),
  aClassPage({ id: 'c2', name: 'CP-B' }),
  aClassPage({ id: 'old', name: 'CP-A', schoolYear: '2025-2026' }),
];
const allClasses = () => ({ items: CLASSES, total: CLASSES.length });

async function openPage() {
  const user = userEvent.setup();
  render(<SchedulePage />, { wrapper: frenchTab() });
  await screen.findByRole('table', { name: 'Emploi du temps' });
  return user;
}

const optionsOf = (label: string) =>
  within(screen.getByLabelText(label))
    .getAllByRole('option')
    .map((option) => option.textContent);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-05T10:00:00Z') });
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('My timetable', () => {
  /** A teacher who has other lessons every year. */
  const myLessons = ({ query }: SentRequest) => {
    const schoolYear = query.get('schoolYear');
    const lesson = aLesson({ subject: `Français ${schoolYear}`, dayOfWeek: 6 });
    return { schoolYear, items: [{ ...lesson, className: 'CP-B' }], total: 1 };
  };

  it('shows the lessons of the year in progress, and those of another year on request', async () => {
    signIn('TEACHER');
    fakeSchoolRoutes({
      'GET /api/classes': allClasses,
      'GET /api/classes/my-schedule': myLessons,
    });
    const user = await openPage();

    expect(screen.getByText('Français 2026-2027')).toBeInTheDocument();
    expect(screen.getByText('CP-B')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Samedi' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Année scolaire'), '2025-2026');

    expect(await screen.findByText('Français 2025-2026')).toBeInTheDocument();
    expect(screen.queryByText('Français 2026-2027')).not.toBeInTheDocument();
  });
});

describe('Timetable of the classes', () => {
  const pages = {
    'GET /api/classes': allClasses,
    'GET /api/classes/c1': () =>
      aClassPage({ id: 'c1', timeSlots: [aLesson({ teacher: RIM, teacherUserId: RIM.id })] }),
    'GET /api/classes/c2': () =>
      aClassPage({ id: 'c2', name: 'CP-B', timeSlots: [aLesson({ subject: 'Musique' })] }),
    'GET /api/classes/old': () =>
      aClassPage({ id: 'old', timeSlots: [aLesson({ subject: 'Arabe' })] }),
  };

  it('offers the classes of one year at a time', async () => {
    signIn('SCHOOL_ADMIN');
    fakeSchoolRoutes(pages);
    const user = await openPage();

    expect(optionsOf('Classe')).toEqual(['CP-A', 'CP-B']);
    expect(screen.getByText('Mathématiques')).toBeInTheDocument();
    expect(screen.getByText('Rim Gharbi')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Classe'), 'CP-B');
    expect(await screen.findByText('Musique')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Année scolaire'), '2025-2026');
    expect(await screen.findByText('Arabe')).toBeInTheDocument();
    expect(optionsOf('Classe')).toEqual(['CP-A']);
  });

  it('does not say that a class has no lesson when they could not be read', async () => {
    signIn('PARENT');
    fakeSchoolRoutes({
      'GET /api/classes': () => ({ items: [CLASSES[1]], total: 1 }),
      'GET /api/classes/c1': () => refuseWith(503, 'DOWN'),
    });
    render(<SchedulePage />, { wrapper: frenchTab() });

    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    expect(screen.queryByText(/Aucun cours/)).not.toBeInTheDocument();
  });

  it('says when a class has no lesson yet', async () => {
    signIn('PARENT');
    fakeSchoolRoutes({
      'GET /api/classes': () => ({ items: [CLASSES[1]], total: 1 }),
      'GET /api/classes/c1': () => aClassPage(),
    });
    render(<SchedulePage />, { wrapper: frenchTab() });

    expect(await screen.findByText('Aucun cours')).toBeInTheDocument();
  });

  it('says when no class is attached to the account', async () => {
    signIn('PARENT');
    fakeSchoolRoutes({ 'GET /api/classes': () => ({ items: [], total: 0 }) });
    render(<SchedulePage />, { wrapper: frenchTab() });

    expect(await screen.findByText('Aucune classe')).toBeInTheDocument();
  });
});
