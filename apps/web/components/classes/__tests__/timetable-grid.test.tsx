import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TimetableGrid, type GridLesson } from '../timetable-grid';

const lesson = (overrides: Partial<GridLesson>): GridLesson => ({
  id: 'l1',
  dayOfWeek: 1,
  periodStart: '08:00',
  periodEnd: '09:00',
  subject: 'Français',
  ...overrides,
});

const show = (lessons: GridLesson[]) =>
  render(<TimetableGrid lessons={lessons} detailOf={() => null} />);
const headings = (role: 'columnheader' | 'rowheader') =>
  screen.getAllByRole(role).map((heading) => heading.textContent);

// A Tuesday, at half past nine by the clock of the school (Tunis is an hour ahead).
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-05T08:30:00Z') });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Timetable grid', () => {
  it('has a row for each time a lesson starts, in order, with the time its lessons end', () => {
    show([
      lesson({ id: 'a', periodStart: '13:30', periodEnd: '14:30' }),
      lesson({ id: 'b', periodStart: '08:15' }),
      lesson({ id: 'c', periodStart: '08:15', dayOfWeek: 2 }),
    ]);

    expect(headings('rowheader')).toEqual(['08:15 – 09:00', '13:30 – 14:30']);
  });

  it('lets a lesson say when it ends, when those of its row do not end together', () => {
    show([
      lesson({ id: 'a', subject: 'Sport', periodEnd: '10:00' }),
      lesson({ id: 'b', dayOfWeek: 2 }),
    ]);

    expect(headings('rowheader')).toEqual(['08:00']);
    const [monday, tuesday] = screen.getAllByRole('cell');
    expect(monday).toHaveTextContent("Sportjusqu'à 10:00");
    expect(tuesday).toHaveTextContent("Françaisjusqu'à 09:00");
  });

  it('shows two lessons that start together in the same cell', () => {
    show([lesson({ id: 'a' }), lesson({ id: 'b', subject: 'Anglais' })]);

    const [monday] = screen.getAllByRole('cell');
    expect(within(monday!).getByText('Français')).toBeInTheDocument();
    expect(within(monday!).getByText('Anglais')).toBeInTheDocument();
  });

  it('adds the weekend only when something is taught then', () => {
    const { rerender } = show([lesson({})]);
    expect(headings('columnheader')).toEqual([
      'Heure',
      'Lundi',
      'Mardi',
      'Mercredi',
      'Jeudi',
      'Vendredi',
    ]);

    rerender(<TimetableGrid lessons={[lesson({ dayOfWeek: 6 })]} detailOf={() => null} />);
    expect(headings('columnheader').at(-1)).toBe('Samedi');
  });

  it('gives those who can only read nothing to press', () => {
    show([lesson({})]);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('gives each subject its own colour, whatever language the school writes it in', () => {
    show([
      lesson({ id: 'a', subject: 'الرياضيات' }),
      lesson({ id: 'b', subject: 'العربية', periodStart: '09:00' }),
      lesson({ id: 'c', subject: 'الرياضيات', dayOfWeek: 2 }),
    ]);

    const cardOf = (subject: string) =>
      screen.getAllByText(subject).map((name) => name.parentElement?.className);
    const [first, again] = cardOf('الرياضيات');
    expect(first).toMatch(/bg-category-\d text-category-\d-ink border-category-\d-edge/);
    expect(first).toBe(again);
    expect(first).not.toBe(cardOf('العربية')[0]);
  });

  it('leaves the hour to the margin: a cell says what, who and where', () => {
    render(
      <TimetableGrid lessons={[lesson({ room: 'Salle 12' })]} detailOf={() => 'Rim Gharbi'} />,
    );

    const [monday] = screen.getAllByRole('cell');
    expect(monday).toHaveTextContent('FrançaisRim GharbiSalle 12');
    expect(monday).not.toHaveTextContent(/\d{2}:\d{2}/);
  });

  it('tells today from the other days, and where the day has got to', () => {
    show([
      lesson({ id: 'a', periodStart: '08:00', periodEnd: '09:00' }),
      lesson({ id: 'b', periodStart: '09:00', periodEnd: '10:00', dayOfWeek: 3 }),
      lesson({ id: 'c', periodStart: '10:00', periodEnd: '11:00' }),
    ]);

    const today = screen.getByRole('columnheader', { name: 'Mardi' });
    expect(today).toHaveAttribute('aria-current', 'date');
    expect(today).toHaveClass('text-primary');
    expect(screen.getByRole('columnheader', { name: 'Lundi' })).not.toHaveAttribute('aria-current');
    // Half past nine: the row of nine o'clock, in the column of Tuesday.
    const [, nine] = screen.getAllByRole('row').slice(1);
    const cells = within(nine!).getAllByRole('cell');
    expect(cells.map((cell) => cell.textContent)).toEqual(['', 'Maintenant', 'Français', '', '']);
    expect(cells[1]).toHaveClass('border-t-2', 'border-primary');
  });

  it('draws no line once the last lesson of the week has ended', () => {
    show([lesson({ periodStart: '08:00', periodEnd: '09:00' })]);

    expect(screen.queryByText('Maintenant')).not.toBeInTheDocument();
  });
});
