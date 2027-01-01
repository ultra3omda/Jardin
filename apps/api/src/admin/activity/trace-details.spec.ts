import { describe, expect, it } from 'vitest';

import { detailsForPlatform, detailsForSchool } from './trace-details';

const CORRECTED = {
  contractId: 'c1',
  fields: ['baseSalary', 'weeklyHours'],
  values: { baseSalary: { from: '900', to: '1400' }, weeklyHours: { from: 20, to: 40 } },
};
const CANCELLED = {
  payslipId: 'p1',
  period: '2026-11',
  reason: 'Saisie sur salaire oubliée',
  baseSalary: '1200',
  grossSalary: '1250',
  totalDeductions: '100',
  netSalary: '1150',
  components: [{ label: 'Avance', kind: 'DEDUCTION', amount: '100' }],
};

describe('what the platform reads of the pay of a school', () => {
  it('is that a salary was changed, not what it is', () => {
    const { details } = detailsForPlatform({ resource: 'contract', metadata: CORRECTED });

    expect(details).toEqual({
      contractId: 'c1',
      fields: ['baseSalary', 'weeklyHours'],
      values: { weeklyHours: { from: 20, to: 40 } },
    });
  });

  it('is the month of a payslip, neither its amounts, its lines nor the reason given', () => {
    const { details } = detailsForPlatform({ resource: 'payslip', metadata: CANCELLED });

    expect(details).toEqual({ payslipId: 'p1', period: '2026-11' });
  });

  it('is that the legal file of somebody changed, nothing of what it says', () => {
    const { details } = detailsForPlatform({
      resource: 'employee_file',
      metadata: {
        employeeId: 'u1',
        fields: ['jobTitle', 'rib'],
        values: { jobTitle: { from: null, to: 'Cuisinière' } },
      },
    });

    expect(details).toEqual({ employeeId: 'u1', fields: ['jobTitle', 'rib'] });
  });

  it('changes nothing for what is not about pay, nor for the school itself', () => {
    const refused = { leaveId: 'l1', reason: 'x' };

    expect(detailsForPlatform({ resource: 'leave', metadata: refused }).details).toEqual(refused);
    expect(detailsForSchool({ action: 'payslip.cancelled', metadata: CANCELLED }).details).toEqual(
      CANCELLED,
    );
  });
});
