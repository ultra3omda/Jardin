/**
 * Somebody the school employs who never opens Klasso, a cleaner or a guard: on the payroll like
 * the others, with no way in, and written to by nobody.
 */
import { UserRole, type Tenant } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PasswordLinksService } from '../src/auth/core/password-links.service';
import { DocumentLinksService } from '../src/auth/document-links/document-links.service';
import { NoticeDeliveryService } from '../src/notifications/delivery/notice-delivery.service';
import { FIXTURE_PASSWORD } from './support/accounts-harness';
import { Payroll } from './support/payroll';
import { type Account, SchoolHarness } from './support/school-harness';

const STAFF = '/api/users/staff';

describe('Somebody employed without access to Klasso (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('no-access');
    const opened = await Payroll.open(harness);
    school = opened.school;
    direction = opened.payroll.direction;
  }, 60_000);

  afterAll(() => harness.stop());

  const stored = (id: string) => harness.prisma.user.findUniqueOrThrow({ where: { id } });
  const add = (data: object = {}) =>
    harness
      .as(direction)
      .post(STAFF)
      .send({ firstName: 'Zohra', lastName: 'Ben Amor', hasAccess: false, ...data });
  const addPerson = async () => (await add().expect(201)).body as { id: string; email: string };

  /** The same person with a password somebody knows: only the lack of access keeps them out. */
  async function withKnownPassword() {
    const { user } = await harness.account(school, UserRole.STAFF);
    return harness.prisma.user.update({ where: { id: user.id }, data: { hasAccess: false } });
  }

  describe('written down by the direction', () => {
    it('has no password, no mail and no address but one that goes nowhere', async () => {
      const mailsBefore = harness.accounts.outbox.length;

      const { body } = await add().expect(201);

      expect(body).toMatchObject({ firstName: 'Zohra', hasAccess: false, role: 'STAFF' });
      expect(body).not.toHaveProperty('tempPassword');
      expect(body.email).toBe(`${body.id}@sans-acces.invalid`);
      expect((await stored(body.id)).emailVerifiedAt).toBeNull();
      expect(harness.accounts.outbox).toHaveLength(mailsBefore);
    });

    it('may share everything with a colleague, and leaves aside an address given by mistake', async () => {
      const email = harness.accounts.email('aside');

      const [first, second] = [await addPerson(), (await add({ email }).expect(201)).body];

      expect(first.id).not.toBe(second.id);
      expect(second.email).not.toBe(email);
    });

    it('is not what happens when the address is only forgotten', async () => {
      await add({ hasAccess: undefined }).expect(400);
      await add({ hasAccess: true }).expect(400);
      await add({ hasAccess: 'no' }).expect(400);
    });

    it('stays within its school', async () => {
      const { id } = await addPerson();
      const elsewhere = await harness.openSchool();
      const stranger = await harness.account(elsewhere, UserRole.SCHOOL_ADMIN);

      const { body } = await harness.as(stranger).get(STAFF).expect(200);

      expect(body.items).toEqual([]);
      await harness.as(stranger).patch(`${STAFF}/${id}`).send({ firstName: 'X' }).expect(404);
    });
  });

  describe('has no way in', () => {
    const post = (path: string, body: object) =>
      harness.accounts.http.post(`/api/auth/${path}`).send(body);

    it('not with a password, even the right one', async () => {
      const { email } = await withKnownPassword();

      await post('login', { email, password: FIXTURE_PASSWORD }).expect(401);
    });

    it('not through a forgotten password, nor a link made before', async () => {
      const { id, email } = await withKnownPassword();
      const links = harness.accounts.app.get(PasswordLinksService);
      const owner = { id, email, tenantSlug: school.slug };
      expect(await links.mintFor(owner, 60_000)).toBeNull();
      await harness.prisma.user.update({ where: { id }, data: { hasAccess: true } });
      const url = new URL((await links.mintFor(owner, 60_000))!);
      await harness.prisma.user.update({ where: { id }, data: { hasAccess: false } });

      const { body } = await post('password/reset', {
        token: url.searchParams.get('token'),
        newPassword: `${FIXTURE_PASSWORD}-new`,
      }).expect(400);
      expect(body.code).toBe('PASSWORD_RESET_TOKEN_UNKNOWN');

      await post('password/forgot', { email });
      expect(harness.accounts.mailsTo(email)).toEqual([]);
    });

    it('not by going on with a session, nor with a link to a document', async () => {
      const { user, token } = await harness.account(school, UserRole.STAFF);
      const session = await harness.accounts.login(user);
      await harness.prisma.user.update({ where: { id: user.id }, data: { hasAccess: false } });

      await harness.accounts.refresh(session.refreshToken).expect(401);
      await harness.as({ user, token }).get('/api/auth/me').expect(401);
      const documents = harness.accounts.app.get(DocumentLinksService);
      const path = '/api/hr/payslips/1/pdf';
      const link = new URL(await documents.mint(path, user), 'http://klasso.test').searchParams;
      await expect(documents.readerBy([...link.values()][0], path)).rejects.toThrow();
    });
  });

  describe('is offered to nobody and told nothing', () => {
    it('is no contact, and holds no appointment', async () => {
      const { id } = await addPerson();
      const as = harness.as(direction);

      const contacts = await as.get('/api/messaging/contacts?pageSize=100').expect(200);
      expect((contacts.body.items as { id: string }[]).map((contact) => contact.id)).not.toContain(
        id,
      );
      await as.post('/api/messaging/conversations').send({ recipientUserId: id }).expect(404);
      await as
        .post('/api/appointments/slots')
        .send({
          staffUserId: id,
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
          endsAt: new Date(Date.now() + 90_000_000).toISOString(),
        })
        .expect(404);
    });

    it('has no notice in a list they will never open', async () => {
      const { id } = await addPerson();

      await harness.accounts.app
        .get(NoticeDeliveryService)
        .tell(school.id, id, { subject: 'message', sender: 'Direction', conversationId: 'none' });

      expect(await harness.prisma.notification.count({ where: { userId: id } })).toBe(0);
    });
  });

  it('has a contract, a leave, a payslip and a file like everybody', async () => {
    const { id } = await addPerson();
    const as = harness.as(direction);
    const whose = {
      employeeName: 'Zohra Ben Amor',
      employeeActive: true,
      employeeHasAccess: false,
    };

    const contract = await as
      .post('/api/hr/contracts')
      .send({ userId: id, type: 'CDI', startDate: '2026-09-01', baseSalary: 700 })
      .expect(201);
    expect(contract.body).toMatchObject(whose);
    const leave = await as
      .post('/api/hr/leaves')
      .send({ userId: id, type: 'PAID', startDate: '2026-11-02', endDate: '2026-11-03' })
      .expect(201);
    expect(leave.body).toMatchObject(whose);
    await as
      .post(`/api/hr/leaves/${leave.body.id}/review`)
      .send({ status: 'APPROVED' })
      .expect(201);
    const file = await as
      .patch(`/api/hr/employee-files/${id}`)
      .send({ jobTitle: 'Agent d’entretien' })
      .expect(200);
    expect(file.body).toMatchObject({ ...whose, jobTitle: 'Agent d’entretien' });
    const payslip = await as
      .post('/api/hr/payslips')
      .send({ userId: id, period: '2026-11' })
      .expect(201);
    expect(payslip.body).toMatchObject(whose);
  });

  describe('is let in by an address', () => {
    it('sent there to choose a password, and told apart in the journal', async () => {
      const { id } = await addPerson();
      const email = harness.accounts.email('let-in');

      const { body } = await harness
        .as(direction)
        .patch(`${STAFF}/${id}`)
        .send({ email })
        .expect(200);

      expect(body).toMatchObject({ email, hasAccess: true });
      const token = await harness.accounts.tokenMailedTo(email);
      const newPassword = `${FIXTURE_PASSWORD}-hers`;
      await harness.accounts.http
        .post('/api/auth/password/reset')
        .send({ token, newPassword })
        .expect(200);
      await harness.accounts.login({ email }, newPassword);
      const traces = await harness.traces(school, 'users.account_updated');
      expect(traces.at(-1)!.metadata).toMatchObject({
        accountId: id,
        fields: ['email', 'hasAccess'],
        values: { hasAccess: { from: false, to: true } },
      });
    });

    it('not by one that goes nowhere, nor by any other correction', async () => {
      const { id } = await addPerson();
      const change = (data: object) =>
        harness.as(direction).patch(`${STAFF}/${id}`).send(data).expect(200);

      expect((await change({ phone: '+216 22 345 678' })).body.hasAccess).toBe(false);
      expect((await change({ email: 'zohra@ecole.invalid' })).body.hasAccess).toBe(false);
      await change({ isActive: false });
      expect((await change({ isActive: true })).body).toMatchObject({
        hasAccess: false,
        deletedAt: null,
      });
    });
  });
});
