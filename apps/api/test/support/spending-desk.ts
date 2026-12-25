import { isoDateIn } from '@ecole-saas/shared';
import { type Tenant, UserRole } from '@prisma/client';

import type { Account, SchoolHarness } from './school-harness';

const TYPED = { category: 'Fournitures', amount: 250.125, method: 'cash' };

/** Who writes the expenses of a school: Sonia, of its staff, records them. Ali, who runs it, corrects them. */
export class SpendingDesk {
  private constructor(
    private readonly harness: SchoolHarness,
    readonly school: Tenant,
    readonly sonia: Account,
    readonly ali: Account,
  ) {}

  static async open(harness: SchoolHarness): Promise<SpendingDesk> {
    const school = await harness.openSchool();
    const member = (role: UserRole, firstName: string, lastName: string) =>
      harness.account(school, role, { firstName, lastName });
    return new SpendingDesk(
      harness,
      school,
      await member(UserRole.STAFF, 'Sonia', 'Trabelsi'),
      await member(UserRole.SCHOOL_ADMIN, 'Ali', 'Mansour'),
    );
  }

  /** Records what was spent today, unless told: the open till takes no cash of a day before. */
  spend(data: object = {}, by = this.sonia) {
    const paidAt = isoDateIn(this.school.timezone);
    return this.harness
      .as(by)
      .post('/api/expenses')
      .send({ ...TYPED, paidAt, ...data });
  }

  change(id: string, data: object) {
    return this.harness.as(this.ali).patch(`/api/expenses/${id}`).send(data);
  }

  remove(id: string, by = this.ali) {
    return this.harness.as(by).delete(`/api/expenses/${id}`);
  }

  list(query = '', by = this.sonia) {
    return this.harness.as(by).get(`/api/expenses${query}`).expect(200);
  }

  async addSupplier(name = 'Papeterie Centrale', by = this.sonia): Promise<string> {
    const { body } = await this.harness.as(by).post('/api/suppliers').send({ name }).expect(201);
    return body.id;
  }
}
