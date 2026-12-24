/**
 * What each side of an appointment learns of what the other one does: in the
 * app, by mail, on the phone and, for a family that may be on its way, by SMS.
 */
import { type SmsLog, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppointmentDesk, REASON, spokenAt } from './support/appointment-desk';
import { phoneToken, type ShownPush, watchPhones } from './support/phone';
import { type Account, SchoolHarness } from './support/school-harness';

const { PARENT, SCHOOL_ADMIN, TEACHER } = UserRole;
const TWO_PM: [string, string] = ['14:00', '14:20'];

interface Told {
  title: string;
  body: string;
}

describe('What people learn about their appointments (e2e)', () => {
  let harness: SchoolHarness;
  let shown: ShownPush[];
  let school: Tenant;
  let desk: AppointmentDesk;
  let direction: Account;
  let teacher: Account;
  let parent: Account;

  beforeAll(async () => {
    shown = watchPhones();
    harness = await SchoolHarness.start('appointment-notices');
  });

  afterAll(async () => {
    await harness.stop();
    vi.unstubAllGlobals();
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    direction = await harness.account(school, SCHOOL_ADMIN, person('Nadia', 'Zribi'));
    teacher = await harness.account(school, TEACHER, person('Amel', 'Trabelsi'));
    parent = await harness.account(school, PARENT, person('Sami', 'Gharbi'));
    desk = await AppointmentDesk.open(harness, direction);
  });

  const person = (firstName: string, lastName: string) => ({
    firstName,
    lastName,
    expoPushToken: phoneToken(),
  });

  const toldTo = async ({ user }: Account, count: number): Promise<Told[]> => {
    const read = () =>
      harness.prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'asc' },
        select: { title: true, body: true },
      });
    const told = await harness.accounts.eventually(read, ({ length }) => length >= count);
    expect(told).toHaveLength(count);
    return told;
  };

  const textsAbout = (relatedId: string, count: number): Promise<SmsLog[]> =>
    harness.accounts.eventually(
      () => harness.prisma.smsLog.findMany({ where: { relatedId }, orderBy: { createdAt: 'asc' } }),
      ({ length }) => length >= count,
    );

  // A push leaves on its own, at times after the mail.
  const pushesTo = ({ user }: Account, count: number) =>
    harness.accounts.eventually(
      () => shown.filter(({ to }) => to === user.expoPushToken),
      ({ length }) => length >= count,
    );

  const mailsTo = ({ user }: Account, count: number) =>
    harness.accounts.eventually(
      () => harness.accounts.mailsTo(user.email).map(({ subject }) => subject),
      ({ length }) => length >= count,
    );

  /** Once a family knows of this one, it would know of all that came before. */
  const somethingElse = async (reader: Account): Promise<void> => {
    const last = await desk.booked(reader, await desk.slotOf(teacher, ['16:00', '16:20']));
    await desk.setStatus(teacher, last, 'CONFIRMED');
    await textsAbout(last, 1);
  };

  it('tells the person asked who wants to see them, when, about whom and why', async () => {
    const child = await harness.addPupil(school, null, { firstName: 'Lina', lastName: 'Gharbi' });
    await harness.linkParent(parent, child);

    await desk.booked(parent, await desk.slotOf(teacher, TWO_PM), {
      studentId: child.id,
      note: 'Nous divorçons.',
    });

    const [request] = await toldTo(teacher, 1);
    expect(request).toEqual({
      title: 'Nouvelle demande de rendez-vous',
      body: `Sami Gharbi demande un rendez-vous au sujet de Lina Gharbi : ${spokenAt('14:00')}. Motif : ${REASON}.`,
    });
    expect(await mailsTo(teacher, 1)).toEqual(['Nouvelle demande de rendez-vous']);
    const pushes = await pushesTo(teacher, 1);
    expect(pushes).toHaveLength(1);
    expect(JSON.stringify([request, pushes])).not.toContain('divorçons');
  });

  it('confirms to the family with whom and when, by the clock of the school', async () => {
    const appointment = await desk.booked(parent, await desk.slotOf(teacher, TWO_PM));
    await desk.setStatus(teacher, appointment, 'CONFIRMED');

    const text = `Votre rendez-vous avec Amel Trabelsi est confirmé : ${spokenAt('14:00')}.`;
    expect(text).toContain('14:00');
    expect(await toldTo(parent, 1)).toEqual([{ title: 'Rendez-vous confirmé', body: text }]);
    expect(await mailsTo(parent, 1)).toEqual(['Rendez-vous confirmé']);
    expect(await textsAbout(appointment, 1)).toMatchObject([
      { body: text, context: 'appointment_confirm' },
    ]);
    // Nobody is told of what they did themselves, nor of what does not concern them.
    await toldTo(teacher, 1);
    await toldTo(direction, 0);
  });

  it('writes the SMS in the language of the family', async () => {
    const reader = await harness.account(school, PARENT, { locale: 'en' });
    const appointment = await desk.booked(reader, await desk.slotOf(teacher, TWO_PM));

    await desk.setStatus(teacher, appointment, 'CONFIRMED');

    const [sms] = await textsAbout(appointment, 1);
    expect(sms!.body).toMatch(/^Your appointment with Amel Trabelsi is confirmed: .*14:00/);
  });

  it('writes an SMS that any phone can show, with a name in the other script', async () => {
    const colleague = await harness.account(school, TEACHER, person('أمل', 'الطرابلسي'));
    const appointment = await desk.booked(parent, await desk.slotOf(colleague, TWO_PM));

    await desk.setStatus(colleague, appointment, 'CONFIRMED');

    const [sms] = await textsAbout(appointment, 1);
    // The marks of direction would be squares on an old phone.
    expect(sms!.body).toBe(
      `Votre rendez-vous avec أمل الطرابلسي est confirmé : ${spokenAt('14:00')}.`,
    );
    const [told] = await toldTo(parent, 1);
    expect(told!.body).toContain('\u2068أمل الطرابلسي\u2069');
  });

  it('says it once, however many times the button is pressed', async () => {
    const appointment = await desk.booked(parent, await desk.slotOf(teacher));

    await Promise.all([1, 2, 3].map(() => desk.setStatus(teacher, appointment, 'CONFIRMED')));
    await desk.setStatus(teacher, appointment, 'CONFIRMED');
    await desk.setStatus(teacher, appointment, 'CANCELLED');

    expect((await toldTo(parent, 2)).map(({ title }) => title)).toEqual([
      'Rendez-vous confirmé',
      'Rendez-vous annulé',
    ]);
    expect((await textsAbout(appointment, 2)).map(({ context }) => context)).toEqual([
      'appointment_confirm',
      'appointment_cancel',
    ]);
  });

  it('tells both sides when the direction cancels for a teacher', async () => {
    const appointment = await desk.booked(parent, await desk.slotOf(teacher, TWO_PM));

    await desk.setStatus(direction, appointment, 'CANCELLED');

    const when = spokenAt('14:00');
    expect(await toldTo(parent, 1)).toEqual([
      {
        title: 'Rendez-vous annulé',
        body: `Le rendez-vous avec Amel Trabelsi est annulé : ${when}.`,
      },
    ]);
    expect((await toldTo(teacher, 2))[1]).toEqual({
      title: 'Rendez-vous annulé',
      body: `Le rendez-vous avec Sami Gharbi est annulé : ${when}.`,
    });
    await toldTo(direction, 0);
  });

  it('tells the person who expects a family that it cancels', async () => {
    const appointment = await desk.booked(parent, await desk.slotOf(teacher));

    await desk.cancelOwn(parent, appointment);

    expect((await toldTo(teacher, 2))[1]!.title).toBe('Rendez-vous annulé');
    await somethingElse(parent);
    expect((await toldTo(parent, 1))[0]!.title).toBe('Rendez-vous confirmé');
    expect(await textsAbout(appointment, 0)).toEqual([]);
  });

  it('leaves alone a family that left, and does not come back on the past', async () => {
    const former = await harness.account(school, PARENT);
    const withFormer = await desk.booked(former, await desk.slotOf(teacher, ['09:00', '09:20']));
    await harness.prisma.user.update({
      where: { id: former.user.id },
      data: { deletedAt: new Date() },
    });
    const pastSlot = await desk.slotOf(teacher, ['10:00', '10:20']);
    const past = await desk.booked(parent, pastSlot);
    await desk.letPass(pastSlot);

    await desk.setStatus(teacher, withFormer, 'CONFIRMED');
    await desk.setStatus(teacher, past, 'CANCELLED');
    await somethingElse(parent);

    expect(await textsAbout(withFormer, 0)).toEqual([]);
    expect(await textsAbout(past, 0)).toEqual([]);
    await toldTo(former, 0);
    expect((await toldTo(parent, 1))[0]!.title).toBe('Rendez-vous confirmé');
  });
});
