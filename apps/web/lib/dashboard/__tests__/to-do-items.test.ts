import { describe, expect, it } from 'vitest';

import { toDoItems } from '@/lib/dashboard/to-do-items';

import { anOverview } from './an-overview';

const SIX_INVOICES_ONE_LATE = {
  pendingPayments: 6,
  amountDue: 2700,
  overduePayments: 1,
  overdueAmount: 450.125,
};
const ONE_ABSENT_ONE_LATE = {
  attendanceTaken: true,
  todayAttendance: { present: 20, absent: 1, late: 1, excused: 3 },
};

const spaced = (text: string | undefined) => text?.replace(/\s/g, ' ');

describe('invoices', () => {
  it('asks the direction to chase only the ones that are past their due day', () => {
    const [invoices, ...others] = toDoItems('SCHOOL_ADMIN', anOverview(SIX_INVOICES_ONE_LATE));

    expect(others).toEqual([]);
    expect(invoices).toMatchObject({
      value: '1',
      label: 'facture en retard',
      // The list it counts, not every invoice of the school.
      href: '/billing?status=OVERDUE',
      cta: 'Voir',
    });
    expect(spaced(invoices?.detail)).toBe('450,125 TND à recouvrer');
  });

  it('asks nothing when no due day is past, however many invoices are open', () => {
    const open = anOverview({ ...SIX_INVOICES_ONE_LATE, overduePayments: 0, overdueAmount: 0 });

    expect(toDoItems('SCHOOL_ADMIN', open)).toEqual([]);
  });

  it('tells a parent all that is left to pay, and what is late in it', () => {
    const [invoices] = toDoItems('PARENT', anOverview(SIX_INVOICES_ONE_LATE));

    expect(invoices).toMatchObject({ value: '6', label: 'factures à régler', href: '/payments' });
    expect(spaced(invoices?.detail)).toBe('2 700,000 TND, dont 1 en retard');
  });

  it('does not call late an invoice that a parent still has time to pay', () => {
    const one = { pendingPayments: 1, amountDue: 150, overduePayments: 0, overdueAmount: 0 };
    const [invoice] = toDoItems('PARENT', anOverview(one));

    expect(invoice).toMatchObject({ label: 'facture à régler', tone: 'warn' });
    expect(spaced(invoice?.detail)).toBe('150,000 TND');
  });

  it('says nothing of the money of the school to those who cannot open it', () => {
    const overview = anOverview(SIX_INVOICES_ONE_LATE);

    expect(toDoItems('STAFF', overview)).toEqual([]);
    expect(toDoItems('TEACHER', overview)).toEqual([]);
  });
});

describe('absences', () => {
  it('counts who is missing or late today', () => {
    const [absences] = toDoItems('SCHOOL_ADMIN', anOverview(ONE_ABSENT_ONE_LATE));

    expect(absences).toMatchObject({
      value: '2',
      label: 'absences ou retards aujourd’hui',
      href: '/absences',
      cta: 'Pointer',
    });
  });

  it('lets the staff see them: only the classroom marks them', () => {
    expect(toDoItems('STAFF', anOverview(ONE_ABSENT_ONE_LATE))[0]).toMatchObject({ cta: 'Voir' });
  });

  it('says nothing before the register is called', () => {
    expect(toDoItems('SCHOOL_ADMIN', anOverview())).toEqual([]);
  });

  it('writes one as one', () => {
    const one = {
      attendanceTaken: true,
      todayAttendance: { present: 20, absent: 1, late: 0, excused: 0 },
    };

    expect(toDoItems('STAFF', anOverview(one))[0]).toMatchObject({
      value: '1',
      label: 'absence ou retard aujourd’hui',
    });
  });
});
