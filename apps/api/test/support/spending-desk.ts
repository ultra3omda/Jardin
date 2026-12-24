import { type Tenant, UserRole } from '@prisma/client';

import type { Account, SchoolHarness } from './school-harness';

const TYPED = { category: 'Fournitures', amount: 250.125, paidAt: '2026-10-05', method: 'cash' };

/** Two people who write the expenses of a school: Sonia records them, Ali corrects them. */
export class SpendingDesk {
  private constructor(
    private readonly harness: SchoolHarness,
    readonly school: Tenant,
    readonly sonia: Account,
    readonly ali: Account,
  ) {}

  static async open(harness: SchoolHarness): Promise<SpendingDesk> {
    const school = await harness.openSchool();
    const member = (firstName: string, lastName: string) =>
      harness.account(school, UserRole.STAFF, { firstName, lastName });
    return new SpendingDesk(
      harness,
      school,
      await member('Sonia', 'Trabelsi'),
      await member('Ali', 'Mansour'),
    );
  }

  spend(data: object = {}, by = this.sonia) {
    return this.harness
      .as(by)
      .post('/api/expenses')
      .send({ ...TYPED, ...data });
  }

  change(id: string, data: object) {
    return this.harness.as(this.ali).patch(`/api/expenses/${id}`).send(data);
  }

  remove(id: string) {
    return this.harness.as(this.ali).delete(`/api/expenses/${id}`);
  }

  list(query = '', by = this.sonia) {
    return this.harness.as(by).get(`/api/expenses${query}`).expect(200);
  }

  async addSupplier(name = 'Papeterie Centrale', by = this.sonia): Promise<string> {
    const { body } = await this.harness.as(by).post('/api/suppliers').send({ name }).expect(201);
    return body.id;
  }
}
