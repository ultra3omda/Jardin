/** The fees of one school, as its direction handles them. */
import { currentSchoolYear, DEFAULT_TIME_ZONE, isoDateIn } from '@ecole-saas/shared';
import { type Class, type Prisma, type Student, type Tenant, UserRole } from '@prisma/client';
import type { Response } from 'supertest';

import type { Account, SchoolHarness } from './school-harness';

const DAY_MS = 86_400_000;

/** A day counted from today, by the calendar of a school in Tunis. */
export const dayFromNow = (days: number): string =>
  isoDateIn(DEFAULT_TIME_ZONE, new Date(Date.now() + days * DAY_MS));

/** What the API answers for a fee of the catalogue. */
export interface FeeType {
  id: string;
  name: string;
  defaultAmount: number;
  schoolYear: string;
  active: boolean;
  assignedCount: number;
}

/** A line of "Impayés". */
export interface UnpaidLine {
  installmentId: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  studentLeft: boolean;
  className: string | null;
  schoolYear: string;
  feeName: string;
  label: string;
  dueDate: string;
  amount: number;
  overdue: boolean;
  invoiceId: string | null;
}

export class FeeOffice {
  /** Two classes of a year never have the same name. */
  private classes = 0;

  private constructor(
    readonly harness: SchoolHarness,
    readonly school: Tenant,
    readonly direction: Account,
  ) {}

  static async open(
    harness: SchoolHarness,
    overrides: Partial<Prisma.TenantUncheckedCreateInput> = {},
  ): Promise<FeeOffice> {
    const school = await harness.openSchool(overrides);
    return new FeeOffice(harness, school, await harness.account(school, UserRole.SCHOOL_ADMIN));
  }

  get prisma() {
    return this.harness.prisma;
  }

  get(path: string): Promise<Response> {
    return this.harness.as(this.direction).get(`/api/billing/${path}`).then();
  }

  post(path: string, body: object = {}): Promise<Response> {
    return this.harness.as(this.direction).post(`/api/billing/${path}`).send(body).then();
  }

  patch(path: string, body: object): Promise<Response> {
    return this.harness.as(this.direction).patch(`/api/billing/${path}`).send(body).then();
  }

  delete(path: string): Promise<Response> {
    return this.harness.as(this.direction).delete(`/api/billing/${path}`).then();
  }

  /** A class and its pupils, one after the other in the register. */
  async classOf(
    size: number,
    data: Partial<Prisma.ClassUncheckedCreateInput> = {},
  ): Promise<{ schoolClass: Class; pupils: Student[] }> {
    this.classes += 1;
    const name = `Classe ${this.classes}`;
    const schoolClass = await this.harness.addClass(this.school, { name, ...data });
    const pupils: Student[] = [];
    for (let rank = 1; rank <= size; rank += 1) {
      const lastName = `${schoolClass.name} ${rank}`;
      pupils.push(await this.harness.addPupil(this.school, schoolClass, { lastName }));
    }
    return { schoolClass, pupils };
  }

  /** A fee of the catalogue: 900 dinars a year, unless the spec says otherwise. */
  async fee(terms: object = {}): Promise<FeeType> {
    const { status, body } = await this.post('fee-types', {
      name: 'Scolarité',
      category: 'STANDARD',
      defaultAmount: 900,
      recurrence: 'YEARLY',
      schoolYear: currentSchoolYear(),
      ...terms,
    });
    if (status !== 201) throw new Error(`Fee refused: ${JSON.stringify(body)}`);
    return body;
  }

  assign(feeTypeId: string, terms: object): Promise<Response> {
    return this.post('fee-assignments/bulk', { feeTypeId, installments: 1, ...terms });
  }

  /** A class whose pupils owe 900 dinars in three months, the first of which is `late` days late. */
  async owing(size: number, late = 40) {
    const { schoolClass, pupils } = await this.classOf(size);
    const fee = await this.fee();
    await this.assign(fee.id, {
      classId: schoolClass.id,
      installments: 3,
      firstDueDate: dayFromNow(-late),
    });
    return { schoolClass, pupils, fee };
  }

  async unpaid(query = ''): Promise<UnpaidLine[]> {
    const { status, body } = await this.get(`unpaid${query}`);
    if (status !== 200) throw new Error(`Unpaid refused: ${JSON.stringify(body)}`);
    return body;
  }

  /** Everything that is owed, late or to come, the oldest first. */
  async owed(): Promise<UnpaidLine[]> {
    return [...(await this.unpaid()), ...(await this.unpaid('?when=upcoming'))];
  }

  /** Invoices these lines of "Impayés" together. */
  async invoice(...lines: UnpaidLine[]): Promise<Response> {
    return this.post('unpaid/invoice', {
      installmentIds: lines.map(({ installmentId }) => installmentId),
    });
  }

  pay(invoiceId: string, amount: number): Promise<Response> {
    return this.post(`invoices/${invoiceId}/payments`, { amount, method: 'cash' });
  }

  /** Moves every instalment of the school, as if these days had gone by. */
  async letPass(days: number): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE fee_installments SET "dueDate" = "dueDate" - ${days}::int
      WHERE "tenantId" = ${this.school.id}`;
  }
}
