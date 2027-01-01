import { afterEach, describe, expect, it } from 'vitest';

import type { Locale } from '@/i18n';
import { closeSchool } from '@/lib/api/__tests__/fake-school-api';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { UserRole } from '@/lib/auth/types';
import { toDoItems } from '@/lib/dashboard/to-do-items';

import { anOverview } from './an-overview';
import { wordsFor } from './words';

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

const waitingFor = (role: UserRole, known: Partial<DashboardOverview>, locale: Locale = 'fr') =>
  toDoItems(role, anOverview(known), wordsFor('PRIMARY_SCHOOL', locale));

afterEach(closeSchool);

describe('invoices', () => {
  it('asks the direction to chase only the ones that are past their due day', () => {
    const [invoices, ...others] = waitingFor('SCHOOL_ADMIN', SIX_INVOICES_ONE_LATE);

    expect(others).toEqual([]);
    expect(invoices).toMatchObject({
      label: '1 facture en retard',
      // The list it counts, not every invoice of the school.
      href: '/billing?status=OVERDUE',
      cta: 'Voir',
      ctaName: 'Voir les factures en retard',
    });
    expect(spaced(invoices?.detail)).toBe('450,125 TND à recouvrer');
  });

  it('asks nothing when no due day is past, however many invoices are open', () => {
    const open = { ...SIX_INVOICES_ONE_LATE, overduePayments: 0, overdueAmount: 0 };

    expect(waitingFor('SCHOOL_ADMIN', open)).toEqual([]);
  });

  it('tells a parent all that is left to pay, and what is late in it', () => {
    const [invoices] = waitingFor('PARENT', SIX_INVOICES_ONE_LATE);

    expect(invoices).toMatchObject({
      label: '6 factures à régler',
      href: '/payments',
      ctaName: 'Voir les factures à régler',
    });
    expect(spaced(invoices?.detail)).toBe('2 700,000 TND, dont 1 en retard');
  });

  it('does not call late an invoice that a parent still has time to pay', () => {
    const one = { pendingPayments: 1, amountDue: 150, overduePayments: 0, overdueAmount: 0 };
    const [invoice] = waitingFor('PARENT', one);

    expect(invoice).toMatchObject({ label: '1 facture à régler', tone: 'warn' });
    expect(spaced(invoice?.detail)).toBe('150,000 TND');
  });

  it('says nothing of the money of the school to those who cannot open it', () => {
    expect(waitingFor('STAFF', SIX_INVOICES_ONE_LATE)).toEqual([]);
    expect(waitingFor('TEACHER', SIX_INVOICES_ONE_LATE)).toEqual([]);
  });
});

describe('absences', () => {
  it('counts who is missing or late today', () => {
    const [absences] = waitingFor('SCHOOL_ADMIN', ONE_ABSENT_ONE_LATE);

    expect(absences).toMatchObject({
      label: "2 absences ou retards aujourd'hui",
      href: '/absences',
      cta: 'Pointer',
      ctaName: 'Pointer les absences et les retards du jour',
    });
  });

  it('lets the staff see them: only the classroom marks them', () => {
    expect(waitingFor('STAFF', ONE_ABSENT_ONE_LATE)[0]).toMatchObject({
      cta: 'Voir',
      ctaName: 'Voir les absences et les retards du jour',
    });
  });

  it('says nothing before the register is called', () => {
    expect(waitingFor('SCHOOL_ADMIN', {})).toEqual([]);
  });

  it('writes one as one', () => {
    const one = {
      attendanceTaken: true,
      todayAttendance: { present: 20, absent: 1, late: 0, excused: 0 },
    };

    expect(waitingFor('STAFF', one)[0]).toMatchObject({
      label: "1 absence ou retard aujourd'hui",
    });
  });
});

describe('in every language', () => {
  it.each(['fr', 'en', 'es', 'ar'] as const)(
    'says on the button the first word of its whole name (%s)',
    (locale) => {
      const known = { ...SIX_INVOICES_ONE_LATE, ...ONE_ABSENT_ONE_LATE };
      const items = (['SCHOOL_ADMIN', 'STAFF', 'PARENT'] as const).flatMap((role) =>
        waitingFor(role, known, locale),
      );

      expect(items).toHaveLength(4);
      // Somebody who speaks to their computer says what is written on the button.
      for (const { cta, ctaName } of items) expect(ctaName.startsWith(`${cta} `)).toBe(true);
    },
  );
});

describe('contracts', () => {
  it('tells the direction, after what is late, how many it has to decide about in time', () => {
    const waiting = waitingFor('SCHOOL_ADMIN', { ...SIX_INVOICES_ONE_LATE, contractsDue: 2 });

    expect(waiting).toHaveLength(2);
    expect(waiting[1]).toMatchObject({ href: '/hr?tab=contracts', tone: 'info' });
    expect(waiting[1]?.label).toMatch(/^2 /);
  });

  it('says nothing when none is due, nor to somebody else', () => {
    expect(waitingFor('SCHOOL_ADMIN', { contractsDue: 0 })).toEqual([]);
    expect(waitingFor('TEACHER', { contractsDue: 2 })).toEqual([]);
  });
});
