import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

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

afterEach(cleanup);

describe('Timetable grid', () => {
  it('has a row for each time a lesson starts, in order', () => {
    show([
      lesson({ id: 'a', periodStart: '13:30' }),
      lesson({ id: 'b', periodStart: '08:15' }),
      lesson({ id: 'c', periodStart: '08:15', dayOfWeek: 2 }),
    ]);

    expect(headings('rowheader')).toEqual(['08:15', '13:30']);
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
      screen.getAllByText(subject).map((name) => name.closest('.border')?.className);
    const [first, again] = cardOf('الرياضيات');
    expect(first).toBe(again);
    expect(first).not.toBe(cardOf('العربية')[0]);
  });
});
