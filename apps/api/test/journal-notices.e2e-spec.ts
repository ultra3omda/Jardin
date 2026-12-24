/** Parents learn that the journal of their child can be read, once for each day. */
import { type Student, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationFanoutService } from '../src/notifications/notification-fanout.service';
import { phoneToken, watchPhones, type ShownPush } from './support/phone';
import { type Account, SchoolHarness } from './support/school-harness';

const MONDAY = '2026-12-21';
const TUESDAY = '2026-12-22';

describe('The journal of a child (e2e)', () => {
  let harness: SchoolHarness;
  let fanout: NotificationFanoutService;
  let school: Tenant;
  let shown: ShownPush[];
  let lina: Student;
  let mother: Account;
  let father: Account;

  beforeAll(async () => {
    shown = watchPhones();
    harness = await SchoolHarness.start('journal-notices');
    fanout = harness.accounts.moduleRef.get(NotificationFanoutService, { strict: false });
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
  });

  beforeEach(async () => {
    lina = await harness.addPupil(school, null, { firstName: 'Lina', lastName: 'Ayari' });
    [mother, father] = await Promise.all([parentOf(lina), parentOf(lina)]);
  });

  afterAll(async () => {
    await harness.stop();
    vi.unstubAllGlobals();
  });

  const newParent = (): Promise<Account> =>
    harness.account(school, UserRole.PARENT, { expoPushToken: phoneToken() });

  async function parentOf(pupil: Student): Promise<Account> {
    const parent = await newParent();
    await harness.linkParent(parent, pupil);
    return parent;
  }

  const listOf = async (reader: Account) =>
    (await harness.as(reader).get('/api/notifications').expect(200)).body.items;

  const pushesTo = ({ user }: Account) => shown.filter(({ to }) => to === user.expoPushToken);

  const tell = ({ user }: Account, day: string, { id } = lina, at = school): Promise<void> =>
    fanout.fanoutJournal(at.id, user.id, 'Lina Ayari', day, id);

  it('is announced to a parent with the way to it', async () => {
    await tell(mother, MONDAY);

    expect(await listOf(mother)).toMatchObject([
      {
        title: 'La journée de Lina Ayari',
        body: 'Le journal du 21 décembre 2026 est prêt pour Lina Ayari.',
        destination: { web: '/journal', mobile: '/(app)/life' },
      },
    ]);
    expect(await listOf(father)).toEqual([]);
  });

  it('is announced once a day, however often it is saved', async () => {
    // Twice at the same moment, then again: a meal, a nap, a photo.
    await Promise.all([tell(mother, MONDAY), tell(mother, MONDAY)]);
    await tell(mother, MONDAY);
    expect(await listOf(mother)).toHaveLength(1);

    await tell(mother, TUESDAY);

    expect(await listOf(mother)).toHaveLength(2);
    const pushes = await harness.accounts.eventually(
      () => pushesTo(mother),
      (received) => received.length > 1,
    );
    expect(pushes.map(({ data }) => data)).toEqual(
      Array(2).fill({ type: 'SYSTEM', screen: '/(app)/life' }),
    );
  });

  it('is announced to each parent, and for each of their children', async () => {
    const adam = await harness.addPupil(school, null, { firstName: 'Adam', lastName: 'Ayari' });
    await tell(mother, MONDAY);

    await tell(father, MONDAY);
    await tell(mother, MONDAY, adam);

    expect(await listOf(father)).toHaveLength(1);
    expect(await listOf(mother)).toHaveLength(2);
  });

  it('is never mailed: it comes back every day', async () => {
    await tell(mother, MONDAY);

    // This one leaves after: once it is there, the other never will.
    await fanout.fanoutAbsence(school.id, mother.user.id, 'Lina Ayari', MONDAY, false);
    const mails = await harness.accounts.eventually(
      () => harness.accounts.mailsTo(mother.user.email),
      (sent) => sent.length > 0,
    );
    expect(mails.map(({ subject }) => subject)).toEqual(['Absence signalée pour Lina Ayari']);
  });

  it.each([
    ['whose account is closed', { deletedAt: new Date() }],
    ['of another school', {}],
  ])('is not announced to a parent %s', async (who, change) => {
    const at = who === 'of another school' ? await harness.openSchool() : school;
    await harness.prisma.user.update({ where: { id: mother.user.id }, data: change });

    await tell(mother, MONDAY, lina, at);

    expect(await harness.prisma.notification.count({ where: { userId: mother.user.id } })).toBe(0);
  });
});
