/**
 * Anybody can sign in to a demo school as its director with one click. Whatever
 * a visitor does there, nothing may leave for a mailbox or a phone: these tests
 * do the same things in a demo school and in a real one, and look at what goes
 * out of the server.
 */
import { createId } from '@paralleldrive/cuid2';
import { AppointmentStatus, SmsStatus, UserRole, type Tenant, type User } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';

const MAIL_HOST = 'api.resend.com';
const PUSH_HOST = 'exp.host';
const SMS_HOST = 'inside.api.orange.tn';

const ANSWERS: Record<string, unknown> = {
  [MAIL_HOST]: { id: 'mail-1' },
  [PUSH_HOST]: { data: [{ status: 'ok', id: 'push-1' }] },
  [SMS_HOST]: { key: 'SMS_SENT_SUCCESSFULLY' },
};

interface OutgoingRequest {
  host: string;
  body: string;
}

interface Visit {
  school: Tenant;
  parent: User;
  /** Address of the parent whose account the director opens during the visit. */
  newcomer: string;
}

describe('What leaves the server', () => {
  let harness: AccountsHarness;
  let demo: Visit;
  let real: Visit;
  const outgoing: OutgoingRequest[] = [];

  beforeAll(async () => {
    vi.stubEnv('ORANGE_SMS_BEARER_TOKEN', 'test-bearer');
    vi.stubEnv('ORANGE_SMS_EMAIL', 'test@klasso.test');
    vi.stubEnv('ORANGE_SMS_PASSWORD', 'test-password');
    vi.stubGlobal('fetch', (url: string | URL, init?: RequestInit) => {
      const { host } = new URL(url);
      outgoing.push({ host, body: String(init?.body) });
      return Promise.resolve(new Response(JSON.stringify(ANSWERS[host]), { status: 200 }));
    });
    harness = await AccountsHarness.start('outside', { keepsMailer: true });

    // The demo first: by the time the real school's messages have all left, the
    // demo's would have too.
    demo = await visit(`demo-${harness.scope}`, '20111111');
    real = await visit(`${harness.scope}-real`, '20222222');
    await harness.eventually(
      () => outgoing.filter(concerns(real)).length,
      (count) => count >= 7,
    );
  });

  afterAll(async () => {
    await harness.stop();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  /** Everything a director can do that writes to somebody. */
  async function visit(slug: string, phone: string): Promise<Visit> {
    const school = await harness.createSchool({ slug });
    const director = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
    const parent = await harness.createAccount(school.id, UserRole.PARENT, {
      phone,
      expoPushToken: `ExponentPushToken[${phone}]`,
      pushEnabled: true,
      emailNotificationsEnabled: true,
    });
    const newcomer = harness.email('newcomer');
    const { accessToken } = await harness.login(director);
    const asDirector = { Authorization: `Bearer ${accessToken}` };

    await harness.http
      .post('/api/users/parents')
      .set(asDirector)
      .send({ email: newcomer, firstName: 'Sami', lastName: 'Gharbi' })
      .expect(201);
    await harness.http
      .post('/api/announcements')
      .set(asDirector)
      .send({ title: 'Votre compte est suspendu', body: 'Appelez ce numéro' })
      .expect(201);
    await harness.http
      .patch(`/api/appointments/${await requestAppointment(school.id, parent.id, director.id)}`)
      .set(asDirector)
      .send({ status: AppointmentStatus.CONFIRMED })
      .expect(200);
    await harness.http.post('/api/auth/password/forgot').send({ email: parent.email }).expect(204);

    return { school, parent, newcomer };
  }

  async function requestAppointment(
    tenantId: string,
    parentUserId: string,
    staffUserId: string,
  ): Promise<string> {
    const type = await harness.prisma.appointmentType.create({
      data: { id: createId(), tenantId, name: 'Entretien', durationMin: 30 },
    });
    const slot = await harness.prisma.appointmentSlot.create({
      data: {
        id: createId(),
        tenantId,
        staffUserId,
        startsAt: new Date('2027-01-11T09:00:00Z'),
        endsAt: new Date('2027-01-11T09:30:00Z'),
        isBooked: true,
      },
    });
    const { id } = await harness.prisma.appointment.create({
      data: { id: createId(), tenantId, slotId: slot.id, typeId: type.id, parentUserId },
    });
    return id;
  }

  function concerns({ parent, newcomer }: Visit) {
    const marks = [parent.email, newcomer, parent.phone!, parent.expoPushToken!];
    return ({ body }: OutgoingRequest) => marks.some((mark) => body.includes(mark));
  }

  it('reaches people by e-mail, on their phone and by SMS from a real school', () => {
    const perHost = Object.fromEntries(
      [MAIL_HOST, PUSH_HOST, SMS_HOST].map((host) => [
        host,
        outgoing.filter((request) => request.host === host && concerns(real)(request)).length,
      ]),
    );

    // Mails: the account, the announcement (twice: the newcomer reads it too),
    // the appointment, the forgotten password.
    expect(perHost).toEqual({ [MAIL_HOST]: 4, [PUSH_HOST]: 2, [SMS_HOST]: 1 });
  });

  it('reaches nobody from a demo school', () => {
    expect(outgoing.filter(concerns(demo))).toEqual([]);
  });

  it('still shows the news inside the demo school', async () => {
    const titles = await harness.eventually(
      async () => {
        const news = await harness.prisma.notification.findMany({
          where: { tenantId: demo.school.id, userId: demo.parent.id },
          select: { title: true },
          orderBy: { title: 'asc' },
        });
        return news.map(({ title }) => title);
      },
      (found) => found.length === 2,
    );

    expect(titles).toEqual(['Annonce : Votre compte est suspendu', 'Rendez-vous confirmé']);
  });

  it('keeps a truthful record of the SMS', async () => {
    const statuses = await harness.prisma.smsLog.findMany({
      where: { tenantId: { in: [demo.school.id, real.school.id] } },
      select: { tenantId: true, status: true },
    });

    expect(statuses).toHaveLength(2);
    expect(statuses).toContainEqual({ tenantId: demo.school.id, status: SmsStatus.SKIPPED });
    expect(statuses).toContainEqual({ tenantId: real.school.id, status: SmsStatus.SENT });
  });
});
