import { afterEach, describe, expect, it } from 'vitest';

import type { Locale } from '@/i18n';
import { closeSchool } from '@/lib/api/__tests__/fake-school-api';
import type { DashboardOverview } from '@/lib/api/dashboard';
import { FIGURES, type FigureId } from '@/lib/dashboard/figures';

import { anOverview } from './an-overview';
import { wordsFor } from './words';

const read = (
  figure: FigureId,
  known: Partial<DashboardOverview>,
  nursery = false,
  locale: Locale = 'fr',
) =>
  FIGURES[figure](anOverview(known), wordsFor(nursery ? 'KINDERGARTEN' : 'PRIMARY_SCHOOL', locale));

/** French writes thousands with a narrow space that cannot be cut: read as a plain one here. */
const spaced = (text: string | null | undefined) => text?.replace(/\s/g, ' ');

afterEach(closeSchool);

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

    expect(figure).toEqual({ value: '1 sur 2', note: 'enfants présents', share: 0.5 });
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

  it('says that no invoice is late', () => {
    expect(
      read('overdueInvoices', { pendingPayments: 600, overduePayments: 0, overdueAmount: 0 }),
    ).toEqual({ value: '0', note: 'Aucune facture en retard' });
  });

  it('is heard with its currency, not as a number and then a word', () => {
    const due = { pendingPayments: 3, amountDue: 150.125 };
    const heard = (overduePayments: number) =>
      spaced(read('amountDue', { ...due, overduePayments }).said);

    expect(heard(0)).toBe('150,125 TND');
    expect(heard(2)).toBe('150,125 TND, dont 2 en retard');
  });

  it('tells a parent what is left to pay, and what is late in it', () => {
    const due = { pendingPayments: 3, amountDue: 150.125, overdueAmount: 50 };

    expect(read('amountDue', { ...due, overduePayments: 0 })).toMatchObject({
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

it('has a share only when there is a whole to be a part of', () => {
  expect(read('present', { presentToday: 11, totalStudents: 14 }, true).share).toBe(11 / 14);
  expect(read('journal', { journalToday: 0, totalStudents: 0 }, true).share).toBeUndefined();
  // A child who left during the day still counts among the present ones.
  expect(read('present', { presentToday: 15, totalStudents: 14 }, true).share).toBe(1);
});

describe('grades', () => {
  it('writes the average like the grade book, with its term', () => {
    expect(read('average', { averageGrade: 12.5, averageTerm: 'Trimestre 1' })).toEqual({
      value: '12,50',
      note: 'Trimestre 1',
      share: 0.625,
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
    share: 9 / 14,
  });
});

it('calls the classes of a nursery groups', () => {
  expect(read('pupils', { totalStudents: 40, classesCount: 2 }, true).note).toBe('2 groupes');
  expect(read('ownPupils', { today: '2026-09-02', classesCount: 0 }, true).note).toBe(
    'Pas de groupe en 2026-2027',
  );
});

describe('in another language', () => {
  const REGISTER = { attendanceRate: 92, classesMarked: 1, classesCount: 5 };
  const LATE = { overduePayments: 2, overdueAmount: 1250.5 };

  it('writes the figures the way it writes numbers', () => {
    expect(read('attendance', REGISTER, false, 'en')).toEqual({
      value: '92%',
      note: 'Roll call taken in 1 class out of 5',
      share: 0.92,
    });
    expect(spaced(read('overdueInvoices', LATE, false, 'en').note)).toBe(
      'TND 1,250.500 to collect',
    );
    expect(read('average', { averageGrade: 12.5 }, false, 'en').value).toBe('12.50');
    expect(spaced(read('attendance', REGISTER, false, 'es').value)).toBe('92 %');
    expect(read('average', { averageGrade: 12.5 }, false, 'es').value).toBe('12,50');
  });

  it('counts in Arabic with its own words for two, for a few and for many', () => {
    const classes = (classesCount: number, nursery = false) =>
      read('pupils', { classesCount }, nursery, 'ar').note;

    expect([1, 2, 3, 11].map((count) => classes(count))).toEqual([
      'قسم واحد',
      'قسمان',
      '3 أقسام',
      '11 قسمًا',
    ]);
    expect(classes(2, true)).toBe('مجموعتان');
  });
});
