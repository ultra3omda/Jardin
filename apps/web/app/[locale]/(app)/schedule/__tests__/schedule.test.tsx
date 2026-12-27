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

/** The week as a wide screen shows it; a phone has the same lessons, one day at a time. */
const grid = () => within(screen.getByRole('table', { name: 'Emploi du temps' }));
const dayList = () => within(screen.getByRole('group', { name: 'Jour affiché' }).parentElement!);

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

    expect(grid().getByText('Français 2026-2027')).toBeInTheDocument();
    expect(grid().getByText('CP-B')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Samedi' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Année scolaire'), '2025-2026');

    expect(await grid().findByText('Français 2025-2026')).toBeInTheDocument();
    expect(screen.queryByText('Français 2026-2027')).not.toBeInTheDocument();
  });

  it('gives a phone the same week one day at a time, on the first day with a lesson', async () => {
    signIn('TEACHER');
    fakeSchoolRoutes({
      'GET /api/classes': allClasses,
      'GET /api/classes/my-schedule': myLessons,
    });
    const user = await openPage();

    // The fifth of January 2027 is a Tuesday, and nothing is taught then.
    expect(screen.getByRole('button', { name: 'Samedi' })).toHaveAttribute('aria-pressed', 'true');
    expect(dayList().getByText('Français 2026-2027')).toBeInTheDocument();
    expect(dayList().getByText('CP-B')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mardi' }));

    expect(dayList().queryByText('Français 2026-2027')).not.toBeInTheDocument();
    expect(dayList().getByText('Aucun cours ce jour-là.')).toBeInTheDocument();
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
    expect(grid().getByText('Mathématiques')).toBeInTheDocument();
    expect(grid().getByText('Rim Gharbi')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Classe'), 'CP-B');
    expect(await grid().findByText('Musique')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Année scolaire'), '2025-2026');
    expect(await grid().findByText('Arabe')).toBeInTheDocument();
    expect(optionsOf('Classe')).toEqual(['CP-A']);
  });

  it('starts again from the week of a class when another one is chosen', async () => {
    signIn('PARENT');
    fakeSchoolRoutes({
      ...pages,
      'GET /api/classes/c1': () =>
        aClassPage({ id: 'c1', timeSlots: [aLesson({}), aLesson({ id: 'l2', dayOfWeek: 6 })] }),
    });
    const user = await openPage();
    await user.click(screen.getByRole('button', { name: 'Samedi' }));

    await user.selectOptions(screen.getByLabelText('Classe'), 'CP-B');
    await grid().findByText('Musique');

    // CP-B has no Saturday: the day chosen for CP-A is not kept, and a pill is pressed.
    expect(screen.queryByRole('button', { name: 'Samedi' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lundi' })).toHaveAttribute('aria-pressed', 'true');
    expect(dayList().getByText('Musique')).toBeInTheDocument();
  });

  it('marks today in the week of the year in progress, and in no other', async () => {
    signIn('SCHOOL_ADMIN');
    fakeSchoolRoutes(pages);
    const user = await openPage();
    // The fifth of January 2027 is a Tuesday.
    const tuesday = () => screen.getByRole('columnheader', { name: 'Mardi' });
    expect(tuesday()).toHaveAttribute('aria-current', 'date');
    expect(screen.getByRole('button', { name: 'Mardi' })).toHaveAttribute('aria-current', 'date');

    await user.selectOptions(screen.getByLabelText('Année scolaire'), '2025-2026');
    await grid().findByText('Arabe');

    expect(tuesday()).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: 'Mardi' })).not.toHaveAttribute('aria-current');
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
    expect(screen.queryByRole('link', { name: 'Ajouter un cours' })).not.toBeInTheDocument();
  });

  it('leads the direction from an empty week to the page where lessons are added', async () => {
    signIn('SCHOOL_ADMIN');
    fakeSchoolRoutes({
      'GET /api/classes': () => ({ items: [CLASSES[1]], total: 1 }),
      'GET /api/classes/c1': () => aClassPage(),
    });
    render(<SchedulePage />, { wrapper: frenchTab() });

    expect(await screen.findByRole('link', { name: 'Ajouter un cours' })).toHaveAttribute(
      'href',
      '/classes/c1',
    );
  });

  it('says when no class is attached to the account', async () => {
    signIn('PARENT');
    fakeSchoolRoutes({ 'GET /api/classes': () => ({ items: [], total: 0 }) });
    render(<SchedulePage />, { wrapper: frenchTab() });

    expect(await screen.findByText('Aucune classe')).toBeInTheDocument();
  });
});
