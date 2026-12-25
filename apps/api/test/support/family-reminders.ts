/** The families who owe something to one school, and what they are told of it. */
import { type Notification, type Student, type User, UserRole } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';
import { expect, vi } from 'vitest';

import { SmsService } from '../../src/common/sms/sms.service';
import { dayFromNow, type FeeOffice, type UnpaidLine } from './fee-office';
import type { Account } from './school-harness';

type ParentData = Partial<User> & { isPrimaryContact?: boolean };

/** `current` gives the office of the test that runs: it is opened again for each of them. */
export function familyReminders(current: () => FeeOffice) {
  const accounts = () => current().harness.accounts;

  async function parentOf(
    studentId: string,
    { isPrimaryContact, ...account }: ParentData = {},
  ): Promise<Account> {
    const { harness, school } = current();
    const parent = await harness.account(school, UserRole.PARENT, account);
    await harness.linkParent(parent, { id: studentId, tenantId: school.id }, { isPrimaryContact });
    return parent;
  }

  /** A pupil who owes 900 dinars in three months, two of which are past due, and their mother. */
  async function owing(mother: ParentData = {}) {
    const office = current();
    const { schoolClass, pupils } = await office.classOf(1);
    const fee = await office.fee();
    await office.assign(fee.id, {
      classId: schoolClass.id,
      installments: 3,
      firstDueDate: dayFromNow(-40),
    });
    const [pupil] = pupils as [Student];
    return {
      pupil,
      mother: await parentOf(pupil.id, { phone: '20 000 001', ...mother }),
      late: await office.unpaid(`?studentId=${pupil.id}`),
      upcoming: await office.unpaid(`?studentId=${pupil.id}&when=upcoming`),
    };
  }

  const received = ({ user }: Account): Promise<Notification[]> =>
    current().prisma.notification.findMany({ where: { userId: user.id } });

  /** The only line in the app of a parent. It is written after the answer. */
  async function reminderOf(parent: Account): Promise<Notification> {
    const [reminder, ...others] = await accounts().eventually(
      () => received(parent),
      (found) => found.length > 0,
    );
    expect(others).toEqual([]);
    return reminder!;
  }

  return {
    parentOf,
    owing,
    received,
    reminderOf,
    /** What an import writes for a parent whose address nobody knows: no mail gets there. */
    invented: () => ({ email: `parent-${createId()}@import.invalid` }),
    change: ({ user: { id } }: Account, data: Partial<User>) =>
      current().prisma.user.update({ where: { id }, data }),
    /** As with the credentials of the provider: none is called here. */
    textsLeave: () =>
      vi.spyOn(accounts().app.get(SmsService), 'isConfigured', 'get').mockReturnValue(true),
    remind: (...lines: UnpaidLine[]) =>
      current().post('unpaid/remind', {
        installmentIds: lines.map(({ installmentId }) => installmentId),
      }),
  };
}
