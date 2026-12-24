/** The mails about an account: from the school, and in the language of whoever reads them. */
import { UserRole, type Tenant } from '@prisma/client';
import { render } from '@react-email/render';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';

const SCHOOL = 'Les Jasmins';
/** The name that a mailbox shows, on the address of the platform. */
const FROM_THE_SCHOOL = /^Les Jasmins <[^<>]+>$/;
const ARABIC = /\p{Script=Arabic}/u;

describe('Mails about an account (e2e)', () => {
  let api: AccountsHarness;
  let school: Tenant;

  beforeAll(async () => {
    api = await AccountsHarness.start('account-mails');
    school = await api.createSchool({ name: SCHOOL, locale: 'ar' });
  });

  afterAll(() => api.stop());

  async function mailTo(address: string) {
    const [mail] = await api.eventually(
      () => api.mailsTo(address),
      (mails) => mails.length > 0,
    );
    return { ...mail!, html: await render(mail!.template) };
  }

  it('confirm an address in the language of its owner', async () => {
    const parent = await api.createAccount(school.id, UserRole.PARENT, {
      locale: 'ar',
      emailVerifiedAt: null,
    });
    const { accessToken } = await api.login(parent);

    await api.http
      .post('/api/auth/email/resend')
      .auth(accessToken, { type: 'bearer' })
      .expect(({ status }) => expect(status).toBeLessThan(300));

    const { from, subject, html } = await mailTo(parent.email);
    expect(from).toMatch(FROM_THE_SCHOOL);
    expect(subject).toMatch(ARABIC);
    expect(html).toMatch(/<html[^>]*dir="rtl"[^>]*lang="ar"/);
  });

  it.each([
    ['ar', /<html[^>]*dir="rtl"[^>]*lang="ar"/],
    ['en', /<html[^>]*dir="ltr"[^>]*lang="en"/],
  ] as const)('open the way to a new password in %s', async (locale, layout) => {
    const teacher = await api.createAccount(school.id, UserRole.TEACHER, { locale });

    await api.http.post('/api/auth/password/forgot').send({ email: teacher.email }).expect(204);

    const { from, subject, html } = await mailTo(teacher.email);
    expect(from).toMatch(FROM_THE_SCHOOL);
    expect(subject).not.toContain('Réinitialisation');
    expect(html).toMatch(layout);
  });

  it('welcome somebody new in the language of the school', async () => {
    const director = await api.createAccount(school.id, UserRole.SCHOOL_ADMIN);
    const { accessToken } = await api.login(director);
    const email = api.email('parent');

    await api.http
      .post('/api/users/parents')
      .auth(accessToken, { type: 'bearer' })
      .send({ email, firstName: 'Salma', lastName: 'Gharbi' })
      .expect(201);

    const { from, subject, html } = await mailTo(email);
    expect(from).toMatch(FROM_THE_SCHOOL);
    expect(subject).toMatch(ARABIC);
    expect(html).toMatch(/<html[^>]*dir="rtl"[^>]*lang="ar"/);
  });
});
