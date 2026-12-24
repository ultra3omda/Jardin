/** What the specs about payslips, contracts and leave need to say in one line. */
import type { EmploymentContract, Payslip, Tenant } from '@prisma/client';
import { UserRole } from '@prisma/client';

import type { Account, SchoolHarness } from './school-harness';

type Dates = { startDate: string; endDate?: string };

/** The director's side of the staff file of one school, through the API. */
export class Payroll {
  constructor(
    private readonly harness: SchoolHarness,
    readonly direction: Account,
  ) {}

  /** A school with somebody to run it. */
  static async open(harness: SchoolHarness): Promise<{ school: Tenant; payroll: Payroll }> {
    const school = await harness.openSchool();
    const direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    return { school, payroll: new Payroll(harness, direction) };
  }

  async hire(
    employee: Account,
    baseSalary: number,
    { startDate, endDate }: Dates = { startDate: '2025-09-01' },
  ): Promise<EmploymentContract> {
    const { body } = await this.harness
      .as(this.direction)
      .post('/api/hr/contracts')
      .send({ userId: employee.user.id, type: 'CDI', startDate, endDate, baseSalary })
      .expect(201);
    return body;
  }

  generate(employee: Account, period: string) {
    return this.harness
      .as(this.direction)
      .post('/api/hr/payslips')
      .send({ userId: employee.user.id, period });
  }

  async draft(employee: Account, period: string): Promise<Payslip> {
    const { body } = await this.generate(employee, period).expect(201);
    return body;
  }

  add(payslip: { id: string }, kind: 'EARNING' | 'DEDUCTION', amount: number, label = 'Prime') {
    return this.harness
      .as(this.direction)
      .post(`/api/hr/payslips/${payslip.id}/components`)
      .send({ label, kind, amount });
  }

  issue(payslip: { id: string }) {
    return this.harness.as(this.direction).post(`/api/hr/payslips/${payslip.id}/issue`);
  }

  async issued(employee: Account, period: string): Promise<Payslip> {
    const { body } = await this.issue(await this.draft(employee, period)).expect(201);
    return body;
  }

  cancel(payslip: { id: string }, reason?: string) {
    return this.harness
      .as(this.direction)
      .post(`/api/hr/payslips/${payslip.id}/cancel`)
      .send({ reason });
  }

  remove(payslip: { id: string }) {
    return this.harness.as(this.direction).delete(`/api/hr/payslips/${payslip.id}`);
  }

  read(payslip: { id: string }) {
    return this.harness.as(this.direction).get(`/api/hr/payslips/${payslip.id}`);
  }
}
