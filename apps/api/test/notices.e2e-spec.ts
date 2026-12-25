/**
 * What people are told when something happens at school: the list of
 * notifications, the mail and the push, each in the language of its reader.
 */
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import { FeeCategory, type Tenant, UserRole } from '@prisma/client';
import { render } from '@react-email/render';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { ResendService, type SendEmailOptions } from '../src/common/email/resend.service';
import { NotificationFanoutService } from '../src/notifications/notification-fanout.service';
import { phoneToken, watchPhones, type ShownPush } from './support/phone';
import { type Account, SchoolHarness } from './support/school-harness';

const CHILD = 'Lina Ayari';
const DAY = new Date('2026-12-02T00:00:00Z');

describe('What people are told (e2e)', () => {
  let harness: SchoolHarness;
  let fanout: NotificationFanoutService;
  let school: Tenant;
  let shown: ShownPush[];
  let webApp: string;

  beforeAll(async () => {
    shown = watchPhones();
    harness = await SchoolHarness.start('notices');
    fanout = harness.accounts.moduleRef.get(NotificationFanoutService, { strict: false });
    webApp = harness.accounts.moduleRef.get(ConfigService).getOrThrow<string>('webAppUrl');
    school = await harness.openSchool({
      name: 'École Les Jasmins',
      timezone: 'Africa/Tunis',
      // Only what the school chose is stored: the rest has to come from the default brand.
      brand: { primaryColor: '#0f766e' },
    });
  });

  afterAll(async () => {
    await harness.stop();
    vi.unstubAllGlobals();
  });

  const parentOf = (overrides: object = {}): Promise<Account> =>
    harness.account(school, UserRole.PARENT, { expoPushToken: phoneToken(), ...overrides });

  const mailTo = async ({ user }: Account): Promise<SendEmailOptions> => {
    const mails = await harness.accounts.eventually(
      () => harness.accounts.mailsTo(user.email),
      (sent) => sent.length > 0,
    );
    expect(mails).toHaveLength(1);
    return mails[0]!;
  };

  const pushTo = async ({ user }: Account): Promise<ShownPush> => {
    const pushes = await harness.accounts.eventually(
      () => shown.filter(({ to }) => to === user.expoPushToken),
      (received) => received.length > 0,
    );
    expect(pushes).toHaveLength(1);
    return pushes[0]!;
  };

  const listOf = async (reader: Account) =>
    (await harness.as(reader).get('/api/notifications').expect(200)).body.items;

  /** A mail that leaves after the ones expected not to: once it is there, they never will. */
  const everythingLeft = async (): Promise<void> => {
    const last = await parentOf({ expoPushToken: null });
    await fanout.fanoutAbsence(school.id, last.user.id, CHILD, DAY, false);
    await mailTo(last);
  };

  describe('in a mail', () => {
    it('speaks Arabic to those who read it, in the name of the school', async () => {
      const parent = await parentOf({ locale: 'ar', firstName: 'سلمى' });

      await fanout.fanoutAbsence(school.id, parent.user.id, CHILD, DAY, false);

      const mail = await mailTo(parent);
      const html = await render(mail.template);
      expect(mail.from).toMatch(/^École Les Jasmins <[^<>]+@[^<>]+>$/);
      // Between two marks: a name in the other script does not disturb the sentence.
      expect(mail.subject).toBe(`تسجيل غياب: \u2068${CHILD}\u2069`);
      expect(html).toMatch(/<html[^>]*dir="rtl"[^>]*lang="ar"/);
      expect(html).toContain('مرحبًا سلمى');
      expect(html).toContain('École Les Jasmins');
      expect(html).toContain('كلاسو');
      expect(html).toContain(`${webApp}/ar/absences`);
      expect(html).not.toMatch(/Bonjour|École SaaS/);
    });

    it.each([
      ['fr', 'Bonjour', 'École Les Jasmins vous écrit avec Klasso'],
      ['en', 'Hello', 'École Les Jasmins writes to you with Klasso'],
      ['es', 'Hola', 'École Les Jasmins te escribe con Klasso'],
    ] as const)('speaks the language of its reader (%s)', async (locale, hello, signature) => {
      const parent = await parentOf({ locale });

      await fanout.fanoutGrade(school.id, parent.user.id, CHILD, 'Calcul', 'Trimestre 1');

      const html = await render((await mailTo(parent)).template);
      expect(html).toMatch(new RegExp(`<html[^>]*dir="ltr"[^>]*lang="${locale}"`));
      expect(html).toContain(hello);
      expect(html).toContain(signature);
      expect(html).toContain(`${webApp}/${locale}/notes`);
    });

    it('wears the colours the school chose, and the default ones for the rest', async () => {
      const parent = await parentOf();

      await fanout.fanoutObservation(school.id, parent.user.id, 'Progrès en lecture', 's1');

      const html = await render((await mailTo(parent)).template);
      expect(html).toContain('background-color:#0f766e');
      expect(html).not.toContain('undefined');
    });
  });

  describe('about health and discipline', () => {
    // In the words of the page it leads to as well: a push travels through other companies.
    const DETAIL = /infirmerie|infirmary|health|EMERGENCY|disciplin|suspension/i;

    it('keeps the detail for those who open the mail or the app', async () => {
      const parent = await parentOf();

      await fanout.fanoutInfirmaryVisit(school.id, parent.user.id, CHILD, 'EMERGENCY');

      const mail = await mailTo(parent);
      const push = await pushTo(parent);
      expect(mail.subject).toBe(`Urgent : contactez l'école au sujet de ${CHILD}`);
      expect(JSON.stringify(push)).not.toMatch(DETAIL);
      expect(push.title).toBe(mail.subject);
      expect(await render(mail.template, { plainText: true })).toContain('en urgence');
      expect((await listOf(parent))[0].title).toBe(`Urgence infirmerie — ${CHILD}`);
    });

    it('shows nothing of it in the preview of a mail either', async () => {
      const parent = await parentOf();

      await fanout.fanoutDisciplineIncident(school.id, parent.user.id, CHILD, 'SUSPENSION');

      const mail = await mailTo(parent);
      const html = await render(mail.template);
      const preview = /display:none[^>]*>([^<]*)/.exec(html)?.[1] ?? '';
      expect(mail.subject).not.toMatch(DETAIL);
      expect(preview).toContain(CHILD);
      expect(preview).not.toMatch(DETAIL);
      expect(JSON.stringify(await pushTo(parent))).not.toMatch(DETAIL);
      expect(html).toContain('suspension');
    });
  });

  describe('and how many of them it gets to', () => {
    it('counts whoever has a phone with Klasso, or a mail at an address that exists', async () => {
      const invented = () => `parent-${createId()}@import.invalid`;
      const people = [
        { expoPushToken: phoneToken(), email: invented() },
        { expoPushToken: null },
        { expoPushToken: null, email: invented() },
        { pushEnabled: false, emailNotificationsEnabled: false },
        { deletedAt: new Date() },
      ];
      const parents = await Promise.all(
        people.map((state) => harness.accounts.createAccount(school.id, UserRole.PARENT, state)),
      );

      const reached = await fanout.countReachable(
        school.id,
        parents.map(({ id }) => id),
      );

      expect(reached).toBe(2);
    });
  });

  describe('and where it leads', () => {
    it('is the same place in the list, the mail and the push', async () => {
      const parent = await parentOf();
      const sender = await harness.account(school, UserRole.TEACHER);

      await fanout.fanoutMessage(school.id, parent.user.id, 'Sonia Trabelsi', 'conv1');

      const [listed] = await listOf(parent);
      expect(listed.destination).toEqual({
        web: '/messages/conv1',
        mobile: '/(app)/messages/conv1',
      });
      expect(await render((await mailTo(parent)).template)).toContain(
        `${webApp}/fr/messages/conv1`,
      );
      expect((await pushTo(parent)).data).toEqual({
        type: 'MESSAGE',
        conversationId: 'conv1',
        screen: '/(app)/messages/conv1',
      });
      expect(await listOf(sender)).toEqual([]);
    });

    it('is known for what was stored before', async () => {
      const parent = await parentOf();
      await harness.prisma.notification.createMany({
        data: [
          {
            id: createId(),
            tenantId: school.id,
            userId: parent.user.id,
            type: 'INVOICE',
            title: 'Nouvelle facture',
            body: 'Une nouvelle facture…',
            data: { studentName: CHILD, amount: 300 },
          },
        ],
      });

      expect((await listOf(parent))[0].destination).toEqual({
        web: '/payments',
        mobile: '/(app)/parent/payments',
      });
    });
  });

  describe('about money', () => {
    it('gives the amount of an invoice to the millime, with the currency', async () => {
      const parent = await parentOf();

      await fanout.fanoutInvoice(school.id, parent.user.id, CHILD, 125.755);

      expect((await listOf(parent))[0].body).toMatch(/125,755\sTND/);
    });

    it('reminds of an amount due with all there is to know, in the language of the parent', async () => {
      const parent = await parentOf({ locale: 'en' });
      const installmentId = await instalmentOf(harness, school);

      await fanout.fanoutPaymentReminder(
        school.id,
        parent.user.id,
        'Rappel: Scolarité (Tranche 2) de 300.000 TND pour Lina Ayari est dû.',
        installmentId,
      );

      const { title, body } = (await listOf(parent))[0];
      expect(title).toBe('Payment reminder');
      for (const fact of ['Scolarité', 'Tranche 2', CHILD, '300.000', '15 January 2027']) {
        expect(body).toContain(fact);
      }
    });
  });

  describe('depends on them', () => {
    it('is nothing at all once their account is closed', async () => {
      const gone = await parentOf();
      await close(harness, gone);

      await fanout.fanoutAbsence(school.id, gone.user.id, CHILD, DAY, false);

      await everythingLeft();
      expect(harness.accounts.mailsTo(gone.user.email)).toEqual([]);
      expect(shown.filter(({ to }) => to === gone.user.expoPushToken)).toEqual([]);
      expect(await harness.prisma.notification.count({ where: { userId: gone.user.id } })).toBe(0);
    });

    it('is not mailed to an account closed while the mail was waiting for its turn', async () => {
      const first = await parentOf();
      const leaving = await parentOf();
      await fanout.fanoutAbsence(school.id, first.user.id, CHILD, DAY, false);
      await fanout.fanoutAbsence(school.id, leaving.user.id, CHILD, DAY, false);
      await close(harness, leaving);

      await everythingLeft();
      expect(harness.accounts.mailsTo(leaving.user.email)).toEqual([]);
    });

    it('stays in the list when they want neither mails nor pushes', async () => {
      const quiet = await parentOf({ pushEnabled: false, emailNotificationsEnabled: false });

      await fanout.fanoutAbsence(school.id, quiet.user.id, CHILD, DAY, false);

      await everythingLeft();
      expect(await listOf(quiet)).toHaveLength(1);
      expect(harness.accounts.mailsTo(quiet.user.email)).toEqual([]);
      expect(shown.filter(({ to }) => to === quiet.user.expoPushToken)).toEqual([]);
    });

    it('never comes from another school', async () => {
      const elsewhere = await harness.openSchool({ name: 'Une autre école' });
      const stranger = await harness.account(elsewhere, UserRole.PARENT);

      await fanout.fanoutAbsence(school.id, stranger.user.id, CHILD, DAY, false);

      await everythingLeft();
      expect(harness.accounts.mailsTo(stranger.user.email)).toEqual([]);
      expect(await listOf(stranger)).toEqual([]);
    });
  });

  it('does not make those who did something wait for the mails', async () => {
    const parent = await parentOf();
    const provider = vi
      .spyOn(harness.accounts.moduleRef.get(ResendService, { strict: false }), 'send')
      .mockImplementation(() => new Promise(() => undefined));

    await fanout.fanoutAbsence(school.id, parent.user.id, CHILD, DAY, false);

    expect(await listOf(parent)).toHaveLength(1);
    await harness.accounts.eventually(
      () => provider.mock.calls.length,
      (calls) => calls > 0,
    );
    provider.mockRestore();
  });
});

const close = ({ prisma }: SchoolHarness, { user }: Account) =>
  prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });

async function instalmentOf(harness: SchoolHarness, school: Tenant): Promise<string> {
  const pupil = await harness.addPupil(school, null, { firstName: 'Lina', lastName: 'Ayari' });
  const schoolYear = '2026-2027';
  const fee = await harness.prisma.feeType.create({
    data: {
      id: createId(),
      tenantId: school.id,
      name: 'Scolarité',
      category: FeeCategory.STANDARD,
      defaultAmount: 900,
      schoolYear,
    },
  });
  const assignment = await harness.prisma.feeAssignment.create({
    data: {
      id: createId(),
      tenantId: school.id,
      studentId: pupil.id,
      feeTypeId: fee.id,
      schoolYear,
      totalAmount: 900,
    },
  });
  const { id } = await harness.prisma.feeInstallment.create({
    data: {
      id: createId(),
      tenantId: school.id,
      assignmentId: assignment.id,
      label: 'Tranche 2',
      dueDate: new Date('2027-01-15'),
      amount: 300,
    },
  });
  return id;
}
