/** Parents who heard that their child was away or late hear it when it was a mistake. */
import { AttendanceStatus, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { NotificationFanoutService } from '../src/notifications/notification-fanout.service';
import { phoneToken, watchPhones, type ShownPush } from './support/phone';
import { type Account, SchoolHarness } from './support/school-harness';

const { ABSENT, EXCUSED, LATE, PRESENT } = AttendanceStatus;

const CHILD = 'Lina Ayari';
const DAY = '2026-12-02';

describe('A late arrival, and what was wrong in the register (e2e)', () => {
  let harness: SchoolHarness;
  let fanout: NotificationFanoutService;
  let school: Tenant;
  let shown: ShownPush[];

  beforeAll(async () => {
    shown = watchPhones();
    harness = await SchoolHarness.start('attendance-notices');
    fanout = harness.accounts.moduleRef.get(NotificationFanoutService, { strict: false });
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
  });

  afterAll(async () => {
    await harness.stop();
    vi.unstubAllGlobals();
  });

  const newParent = (overrides: object = {}): Promise<Account> =>
    harness.account(school, UserRole.PARENT, { expoPushToken: phoneToken(), ...overrides });

  /** What a parent reads in their list, in the subject of their mail and on their phone. */
  async function whatIsRead({ user, ...reader }: Account) {
    const { items } = (
      await harness
        .as({ user, ...reader })
        .get('/api/notifications')
        .expect(200)
    ).body;
    const mails = await harness.accounts.eventually(
      () => harness.accounts.mailsTo(user.email),
      (sent) => sent.length > 0,
    );
    const pushes = await harness.accounts.eventually(
      () => shown.filter(({ to }) => to === user.expoPushToken),
      (received) => received.length > 0,
    );
    return { items, subjects: mails.map(({ subject }) => subject), pushes };
  }

  it('tells of a late arrival everywhere, and leads to the absences', async () => {
    const parent = await newParent();

    await fanout.fanoutLateArrival(school.id, parent.user.id, CHILD, DAY);

    const title = `Retard signalé pour ${CHILD}`;
    const { items, subjects, pushes } = await whatIsRead(parent);
    expect(items).toMatchObject([
      {
        type: 'ATTENDANCE',
        title,
        body: `Un retard a été enregistré pour ${CHILD} le 2 décembre 2026.`,
        destination: { web: '/absences' },
      },
    ]);
    expect(subjects).toEqual([title]);
    expect(pushes).toMatchObject([{ title }]);
  });

  it.each([
    [ABSENT, PRESENT, `Absence annulée pour ${CHILD}`, 'était bien là'],
    [EXCUSED, LATE, `Absence annulée pour ${CHILD}`, 'avait seulement du retard'],
    [LATE, PRESENT, `Retard annulé pour ${CHILD}`, "était à l'heure"],
  ])('corrects %s into %s wherever it was announced', async (from, to, title, what) => {
    const parent = await newParent();

    await fanout.fanoutAttendanceCorrection(school.id, parent.user.id, CHILD, DAY, { from, to });

    const { items, subjects, pushes } = await whatIsRead(parent);
    expect(items).toMatchObject([{ title, destination: { web: '/absences' } }]);
    expect(items[0].body).toContain(what);
    expect(subjects).toEqual([title]);
    expect(pushes).toMatchObject([{ title }]);
  });

  it('is written in the language of the parent', async () => {
    const parent = await newParent({ locale: 'en' });

    await fanout.fanoutAttendanceCorrection(school.id, parent.user.id, CHILD, DAY, {
      from: ABSENT,
      to: PRESENT,
    });

    const { items } = await whatIsRead(parent);
    expect(items[0]).toMatchObject({
      title: `Absence cancelled: ${CHILD}`,
      body: `The absence reported for 2 December 2026 is cancelled: ${CHILD} was there.`,
    });
  });
});
