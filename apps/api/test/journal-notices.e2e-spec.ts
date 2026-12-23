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

  it('is announced to the parents linked to the child, and to nobody else', async () => {
    const stranger = await newParent();
    const gone = await parentOf(lina);
    await harness.prisma.user.update({
      where: { id: gone.user.id },
      data: { deletedAt: new Date() },
    });

    await fanout.fanoutJournal(school.id, lina.id, MONDAY);

    for (const parent of [mother, father]) {
      expect(await listOf(parent)).toMatchObject([
        {
          title: 'La journée de Lina Ayari',
          body: 'Le journal du 21 décembre 2026 est prêt pour Lina Ayari.',
          destination: { web: '/journal', mobile: '/(app)/life' },
        },
      ]);
    }
    expect(await listOf(stranger)).toEqual([]);
    expect(await harness.prisma.notification.count({ where: { userId: gone.user.id } })).toBe(0);
  });

  it('is announced once a day, however often it is saved', async () => {
    // Twice at the same moment, then again: a meal, a nap, a photo.
    await Promise.all([MONDAY, MONDAY].map((day) => fanout.fanoutJournal(school.id, lina.id, day)));
    await fanout.fanoutJournal(school.id, lina.id, MONDAY);
    expect(await listOf(mother)).toHaveLength(1);

    await fanout.fanoutJournal(school.id, lina.id, TUESDAY);

    expect(await listOf(mother)).toHaveLength(2);
    const pushes = await harness.accounts.eventually(
      () => pushesTo(mother),
      (received) => received.length > 1,
    );
    expect(pushes.map(({ data }) => data)).toEqual(
      Array(2).fill({ type: 'SYSTEM', screen: '/(app)/life' }),
    );
  });

  it('is announced to a parent who joins during the day, not again to the other', async () => {
    await fanout.fanoutJournal(school.id, lina.id, MONDAY);
    const aunt = await parentOf(lina);

    await fanout.fanoutJournal(school.id, lina.id, MONDAY);

    expect(await listOf(aunt)).toHaveLength(1);
    expect(await listOf(mother)).toHaveLength(1);
  });

  it('is never mailed: it comes back every day', async () => {
    await fanout.fanoutJournal(school.id, lina.id, MONDAY);

    // This one leaves after: once it is there, the others never will.
    await fanout.fanoutAbsence(school.id, father.user.id, 'Lina Ayari', MONDAY, false);
    const mails = await harness.accounts.eventually(
      () => harness.accounts.mailsTo(father.user.email),
      (sent) => sent.length > 0,
    );
    expect(mails.map(({ subject }) => subject)).toEqual(['Absence signalée pour Lina Ayari']);
    expect(harness.accounts.mailsTo(mother.user.email)).toEqual([]);
  });

  it('says nothing of a child of another school', async () => {
    const elsewhere = await harness.openSchool();

    await fanout.fanoutJournal(elsewhere.id, lina.id, MONDAY);

    expect(await listOf(mother)).toEqual([]);
  });
});
