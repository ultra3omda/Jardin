import { salaryOn } from '@ecole-saas/shared';
import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { demoSchoolOn, SOME_DAYS } from '../../test/support/demo-rows';
import { computePayslipTotals } from '../hr/payroll.service';
import { DEMO_SCHOOL_SLUGS } from './demo-login.tenants';

const dayOf = (date: Date | string | null | undefined): string =>
  date ? new Date(date).toISOString().slice(0, 10) : '';

const CAME = new Set(['PRESENT', 'LATE']);

describe.each(DEMO_SCHOOL_SLUGS)('The canteen of %s', (slug) => {
  it('has a menu for every school day of this week and the next', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn(slug, day);
      const dishes = new Map(of('Dish').map(({ id, name }) => [id, name]));

      const menus = of('CanteenMenu');
      expect(
        menus.map(({ date }) => dayOf(date)),
        day,
      ).toEqual(school.clock.mealDays);
      for (const { starter, main, dessert, vegetarian, dishIds } of menus) {
        const named = (Array.isArray(dishIds) ? dishIds : []).map((id) => dishes.get(id));
        expect([starter, main, dessert, vegetarian]).toEqual(named);
      }
    }
  });

  it('books meals for the children of the demo parent, and served those of the days before', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn(slug, day);
      const { today } = school.clock;

      for (const { id, firstName } of school.children) {
        const mine = of('CanteenReservation').filter(({ studentId }) => studentId === id);
        const ahead = mine.filter(({ date }) => dayOf(date) >= today);
        expect(ahead.length, `${firstName} on ${day}`).toBeGreaterThan(0);
      }
      const wrong = of('CanteenReservation').filter(
        ({ date, status }) => status === (dayOf(date) < today ? 'RESERVED' : 'SERVED'),
      );
      expect(wrong, day).toEqual([]);
      const statuses = of('CanteenReservation').map(({ status }) => status);
      expect(statuses, day).toContain('CANCELLED');
    }
  });

  it('serves no meal to a child who was away', () => {
    for (const day of SOME_DAYS) {
      const { of } = demoSchoolOn(slug, day);
      const away = new Set(
        of('Attendance')
          .filter(({ status }) => !CAME.has(String(status)))
          .map(({ studentId, date }) => `${studentId} ${dayOf(date)}`),
      );

      const served = of('CanteenReservation')
        .filter(({ status }) => status !== 'CANCELLED')
        .map(({ studentId, date }) => `${studentId} ${dayOf(date)}`);
      expect(
        served.filter((meal) => away.has(meal)),
        day,
      ).toEqual([]);
    }
  });
});

describe.each(DEMO_SCHOOL_SLUGS)('The health and the buses of %s', (slug) => {
  const { of, school } = demoSchoolOn(slug, '2026-12-23');
  const mine = new Set(school.children.map(({ id }) => id));

  it('have a record, a vaccine and a visit to the infirmary for the demo parent', () => {
    for (const { id, firstName } of school.children) {
      const records = of('HealthRecord').filter(({ studentId }) => studentId === id);
      expect(records, firstName).toHaveLength(1);
      const vaccines = of('Vaccination').filter(({ studentId }) => studentId === id);
      expect(vaccines.length, firstName).toBeGreaterThan(0);
    }
    expect(of('InfirmaryVisit').some(({ studentId }) => mine.has(studentId))).toBe(true);
  });

  it('never show a child at the infirmary on a day the child was away', () => {
    for (const day of SOME_DAYS) {
      const written = demoSchoolOn(slug, day);
      for (const { studentId, visitedAt, reason } of written.of('InfirmaryVisit')) {
        const line = written
          .of('Attendance')
          .find((l) => l.studentId === studentId && dayOf(l.date) === dayOf(visitedAt));
        expect(CAME.has(String(line?.status)), `${reason} on ${dayOf(visitedAt)}`).toBe(true);
      }
    }
  });

  it('take the child of the demo parent to school, in a bus with a seat for everybody', () => {
    expect(of('TransportAssignment').some(({ studentId }) => mine.has(studentId))).toBe(true);

    for (const { id, name, capacity } of of('BusRoute')) {
      const seats = of('TransportAssignment').filter(({ routeId }) => routeId === id);
      expect(seats.length, name).toBeGreaterThan(0);
      expect(seats.length, name).toBeLessThanOrEqual(capacity ?? 0);
      const stops = of('BusStop').filter(({ routeId }) => routeId === id);
      expect(stops.map(({ order }) => order)).toEqual(stops.map((_, i) => i));
      const ofRoute = new Set(stops.map((stop) => stop.id));
      expect(
        seats.every(({ stopId }) => stopId && ofRoute.has(stopId)),
        name,
      ).toBe(true);
    }
  });
});

describe.each(DEMO_SCHOOL_SLUGS)('The team of %s', (slug) => {
  it('is under contract since a year that has begun, the director apart', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn(slug, day);
      const team = school.plan.team.map(({ key }) => school.accountId(key));
      const personas = slug === 'demo-ecole' ? ['prof', 'staff'] : ['anim', 'staff'];
      const employees = [...personas.map((key) => school.accountId(key)), ...team].sort();

      expect(
        of('EmploymentContract')
          .map(({ userId }) => userId)
          .sort(),
        day,
      ).toEqual(employees);
      for (const { startDate } of of('EmploymentContract')) {
        expect(dayOf(startDate) < school.clock.today, day).toBe(true);
      }
    }
  });

  it('has a payslip for each of the last two months, whose lines add up', () => {
    for (const day of ['2026-12-23', '2027-01-02', '2027-03-31']) {
      const { of, school } = demoSchoolOn(slug, day);
      const month = school.clock.today.slice(0, 7);
      const contracts = of('EmploymentContract');
      const periods = [...new Set(of('Payslip').map(({ period }) => period))];
      expect(periods, day).toHaveLength(2);
      expect(
        periods.every((period) => period < month),
        day,
      ).toBe(true);

      for (const slip of of('Payslip')) {
        const lines = of('PayslipComponent')
          .filter(({ payslipId }) => payslipId === slip.id)
          .map(({ kind, amount }) => ({ kind, amount: asDecimal(amount) }));
        expect(lines.length).toBeGreaterThan(0);
        const contract = contracts.find(({ userId }) => userId === slip.userId);
        const salarySteps = of('ContractSalaryStep')
          .filter(({ contractId }) => contractId === contract?.id)
          .map(({ effectiveOn, baseSalary }) => ({
            effectiveOn: dayOf(effectiveOn),
            baseSalary: String(baseSalary),
          }));
        const dated = { baseSalary: String(contract?.baseSalary), salarySteps };
        expect(Number(slip.baseSalary)).toBe(
          Number(salaryOn(dated, `${slip.period}-28`).baseSalary),
        );
        expect({
          grossSalary: Number(slip.grossSalary),
          totalDeductions: Number(slip.totalDeductions),
          netSalary: Number(slip.netSalary),
        }).toEqual(asNumbers(computePayslipTotals(asDecimal(slip.baseSalary), lines)));
      }
    }
  });

  it('has leave to approve, and nobody answered their own request', () => {
    for (const day of SOME_DAYS) {
      const { of } = demoSchoolOn(slug, day);
      const leaves = of('LeaveRequest');

      expect(
        leaves.some(({ status }) => (status ?? 'PENDING') === 'PENDING'),
        day,
      ).toBe(true);
      for (const { status, reviewedById, reviewedAt, reviewNote, userId } of leaves) {
        const answered = status !== undefined && status !== 'PENDING';
        expect([reviewedById != null, reviewedAt != null]).toEqual([answered, answered]);
        expect(reviewedById).not.toBe(userId);
        if (status === 'REJECTED') expect(reviewNote).toBeTruthy();
      }
    }
  });
});

const asDecimal = (amount: Prisma.Decimal.Value | Prisma.DecimalJsLike): Prisma.Decimal =>
  new Prisma.Decimal(amount.toString());

const asNumbers = (totals: object): Record<string, number> =>
  Object.fromEntries(Object.entries(totals).map(([name, value]) => [name, Number(value)]));
