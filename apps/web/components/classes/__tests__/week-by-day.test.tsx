import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { GridLesson } from '../timetable-grid';
import { WeekByDay } from '../week-by-day';

const lesson = (overrides: Partial<GridLesson>): GridLesson => ({
  id: 'l1',
  dayOfWeek: 1,
  periodStart: '08:00',
  periodEnd: '09:00',
  subject: 'Français',
  ...overrides,
});

const WEEK = [
  lesson({ id: 'a', subject: 'Français' }),
  lesson({ id: 'b', subject: 'Musique', dayOfWeek: 2, periodStart: '10:00', periodEnd: '11:00' }),
  lesson({ id: 'c', subject: 'Calcul', dayOfWeek: 2, room: 'Salle 12' }),
];

/** The week being lived, unless told otherwise. */
const show = (lessons: GridLesson[] = WEEK, isCurrent = true) =>
  render(<WeekByDay lessons={lessons} detailOf={() => 'Rim Gharbi'} isCurrent={isCurrent} />);
const pill = (day: string) => screen.getByRole('button', { name: day });
const lessonsShown = () => screen.getAllByRole('listitem').map((line) => line.textContent);

// A Tuesday, by the clock of the school.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-05T08:30:00Z') });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('The week, one day at a time', () => {
  it('opens on today, with its lessons only, in the order of the day', () => {
    show();

    expect(pill('Mardi')).toHaveAttribute('aria-pressed', 'true');
    expect(pill('Mardi')).toHaveAttribute('aria-current', 'date');
    expect(pill('Lundi')).toHaveAttribute('aria-pressed', 'false');
    expect(lessonsShown()).toEqual([
      '08:0009:00CalculRim GharbiSalle 12',
      '10:0011:00MusiqueRim Gharbi',
    ]);
    expect(screen.getByRole('list', { name: 'Mardi' })).toBeInTheDocument();
  });

  it('shows another day when its pill is pressed', async () => {
    show();

    await userEvent.click(pill('Lundi'));

    expect(pill('Lundi')).toHaveAttribute('aria-pressed', 'true');
    expect(pill('Mardi')).toHaveAttribute('aria-pressed', 'false');
    expect(lessonsShown()).toEqual(['08:0009:00FrançaisRim Gharbi']);
  });

  it('opens on the first day with a lesson, and marks no day, in the week of another year', () => {
    show(WEEK, false);

    expect(pill('Lundi')).toHaveAttribute('aria-pressed', 'true');
    expect(pill('Mardi')).not.toHaveAttribute('aria-current');
  });

  it('opens on the first day with a lesson when nothing is taught today', () => {
    show([lesson({ dayOfWeek: 4 })]);

    expect(pill('Jeudi')).toHaveAttribute('aria-pressed', 'true');
    expect(lessonsShown()).toHaveLength(1);
  });

  it('says that a day has no lesson, instead of an empty list', async () => {
    show();

    await userEvent.click(pill('Vendredi'));

    expect(screen.getByText('Aucun cours ce jour-là.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('has a pill for each working day, and for the weekend only when something is taught then', () => {
    const { rerender } = show();
    const days = () =>
      within(screen.getByRole('group', { name: 'Jour affiché' }))
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label'));
    expect(days()).toEqual(['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi']);

    rerender(<WeekByDay lessons={[lesson({ dayOfWeek: 6 })]} detailOf={() => null} />);
    expect(days().at(-1)).toBe('Samedi');
  });

  it('is a list, not a table: nothing to scroll sideways on a phone', () => {
    show();

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('gives a subject the tint it has in the grid of the week', () => {
    show();

    expect(screen.getByText('Calcul').parentElement?.className).toMatch(
      /bg-category-\d text-category-\d-ink border-category-\d-edge/,
    );
  });
});
