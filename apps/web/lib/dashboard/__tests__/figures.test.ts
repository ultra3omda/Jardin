import { describe, expect, it } from 'vitest';

import type { DashboardOverview } from '@/lib/api/dashboard';
import { FIGURES, type FigureId } from '@/lib/dashboard/figures';
import { schoolTermsOf } from '@/lib/school/use-school-terms';

import { anOverview } from './an-overview';

const read = (figure: FigureId, known: Partial<DashboardOverview>, nursery = false) =>
  FIGURES[figure](anOverview(known), schoolTermsOf(nursery ? 'KINDERGARTEN' : 'PRIMARY_SCHOOL'));

/** French writes thousands with a narrow space that cannot be cut: read as a plain one here. */
const spaced = (text: string | null | undefined) => text?.replace(/\s/g, ' ');

describe('attendance', () => {
  it('is not zero as long as nobody called the register', () => {
    const notTaken = { value: null, note: 'Appel non fait' };

    expect(read('attendance', { totalStudents: 30 })).toEqual(notTaken);
    expect(read('present', { totalStudents: 14 }, true)).toEqual(notTaken);
    expect(read('childAttendance', { totalStudents: 1 }, true)).toEqual(notTaken);
  });

  it('says how much of the school the rate covers', () => {
    const { value, note } = read('attendance', {
      attendanceTaken: true,
      attendanceRate: 92,
      classesMarked: 1,
      classesCount: 5,
    });

    expect(spaced(value)).toBe('92 %');
    expect(note).toBe('Appel fait dans 1 classe sur 5');
  });

  it('says in a word where the only child of a parent is', () => {
    const marked = (status: 'present' | 'late' | 'absent' | 'excused', presentToday: number) =>
      read(
        'childAttendance',
        {
          totalStudents: 1,
          attendanceTaken: true,
          presentToday,
          todayAttendance: { present: 0, late: 0, absent: 0, excused: 0, [status]: 1 },
        },
        true,
      ).value;

    expect(marked('present', 1)).toBe('Présent');
    expect(marked('late', 1)).toBe('Retard');
    expect(marked('absent', 0)).toBe('Absent');
    expect(marked('excused', 0)).toBe('Excusé');
  });

  it('counts the children of a parent who has several', () => {
    const figure = read(
      'childAttendance',
      {
        totalStudents: 2,
        attendanceTaken: true,
        presentToday: 1,
        todayAttendance: { present: 1, late: 0, absent: 1, excused: 0 },
      },
      true,
    );

    expect(figure).toEqual({ value: '1 sur 2', note: 'enfants présents' });
  });
});

describe('money', () => {
  it('counts as late only what is past its due day, with the three decimals of the dinar', () => {
    const { value, note } = read('overdueInvoices', {
      pendingPayments: 6,
      amountDue: 3000,
      overduePayments: 1,
      overdueAmount: 1250.5,
    });

    expect(value).toBe('1');
    expect(spaced(note)).toBe('1 250,500 TND à recouvrer');
  });

  it('says that no due day is past', () => {
    expect(
      read('overdueInvoices', { pendingPayments: 600, overduePayments: 0, overdueAmount: 0 }),
    ).toEqual({ value: '0', note: 'Aucune échéance dépassée' });
  });

  it('tells a parent what is left to pay, and what is late in it', () => {
    const due = { pendingPayments: 3, amountDue: 150.125, overdueAmount: 50 };

    expect(read('amountDue', { ...due, overduePayments: 0 })).toEqual({
      value: '150,125',
      note: 'TND',
    });
    expect(read('amountDue', { ...due, overduePayments: 1 }).note).toBe(
      'TND, dont 1 facture en retard',
    );
    expect(read('amountDue', { ...due, overduePayments: 2 }).note).toBe(
      'TND, dont 2 factures en retard',
    );
    expect(read('amountDue', { pendingPayments: 0, amountDue: 0, overduePayments: 0 })).toEqual({
      value: '0',
      note: 'Aucune facture à régler',
    });
  });
});

describe('grades', () => {
  it('writes the average like the grade book, with its term', () => {
    expect(read('average', { averageGrade: 12.5, averageTerm: 'Trimestre 1' })).toEqual({
      value: '12,50',
      note: 'Trimestre 1',
    });
  });

  it('says why there is no average', () => {
    expect(read('average', { averageTerm: 'Trimestre 1' })).toEqual({
      value: null,
      note: 'Pas encore de note',
    });
    expect(read('average', {})).toEqual({ value: null, note: 'Aucune période en cours' });
  });
});

it('says that the classes of the year are still to be made, rather than counting none', () => {
  const september = { today: '2026-09-02', totalStudents: 40, classesCount: 0 };

  expect(read('pupils', september)).toEqual({ value: '40', note: 'Pas de classe en 2026-2027' });
  expect(read('pupils', { ...september, today: '2027-07-31' }).note).toBe(
    'Pas de classe en 2026-2027',
  );
});

it('writes one and many as they are written', () => {
  expect(read('pupils', { totalStudents: 1, classesCount: 1 })).toEqual({
    value: '1',
    note: '1 classe',
  });
  expect(read('pupils', { totalStudents: 40, classesCount: 2 }).note).toBe('2 classes');
  expect(read('journal', { journalToday: 9, totalStudents: 14 }, true)).toEqual({
    value: '9',
    note: 'sur 14 enfants',
  });
});
