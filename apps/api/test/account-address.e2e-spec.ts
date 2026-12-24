/**
 * The address of an account corrected by the school: it is what the person signs in with, and
 * where the links that open the account are sent.
 */
import { UserRole, type Tenant } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { AccountSessionsService } from '../src/auth/core/account-sessions.service';
import { PasswordLinksService } from '../src/auth/core/password-links.service';
import { ParentLinksService } from '../src/parent-relations/parent-links.service';
import { WelcomeMailService } from '../src/users/accounts/welcome-mail.service';
import { FIXTURE_PASSWORD } from './support/accounts-harness';
import { type Account, SchoolHarness } from './support/school-harness';

// As in production, where the request has no transaction of its own.
vi.hoisted(() => vi.stubEnv('RLS_SESSION_ENABLED', 'false'));

describe('The address of an account (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('address');
    school = await harness.openSchool();
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
  }, 60_000);

  afterAll(async () => {
    await harness.stop();
    vi.unstubAllEnvs();
  });

  const address = (name = 'person') => harness.accounts.email(name);
  const change = ({ user }: Account, data: object, path = 'parents') =>
    harness.as(direction).patch(`/api/users/${path}/${user.id}`).send(data);
  const signIn = (email: string, password = FIXTURE_PASSWORD) =>
    harness.accounts.http.post('/api/auth/login').send({ email, password });
  const choose = (token: string, newPassword = `${FIXTURE_PASSWORD}-new`) =>
    harness.accounts.http.post('/api/auth/password/reset').send({ token, newPassword });
  const openTeacher = async (email: string) => {
    const { body } = await harness
      .as(direction)
      .post('/api/users/teachers')
      .send({ email, firstName: 'Rym', lastName: 'Jaziri' })
      .expect(201);
    return body as { id: string; email: string; tempPassword: string };
  };
  const correct = (id: string, email: string) =>
    harness.as(direction).patch(`/api/users/teachers/${id}`).send({ email }).expect(200);
  const childrenOf = async (parent: Account) => {
    const { body } = await harness.as(parent).get('/api/students').expect(200);
    return (body.items as { id: string }[]).map(({ id }) => id);
  };

  it('is the one to sign in with as soon as it is changed', async () => {
    const parent = await harness.account(school, UserRole.PARENT);
    const email = address('Corrected');

    const { body } = await change(parent, { email }).expect(200);

    expect(body.email).toBe(email.toLowerCase());
    await signIn(email).expect(200);
    await signIn(parent.user.email).expect(401);
  });

  it('is confirmed again, from the new mailbox', async () => {
    const parent = await harness.account(school, UserRole.PARENT);
    const email = address();
    await change(parent, { email }).expect(200);

    const token = await harness.accounts.tokenMailedTo(email);
    const verified = () =>
      harness.prisma.user.findUniqueOrThrow({
        where: { id: parent.user.id },
        select: { emailVerifiedAt: true },
      });
    expect((await verified()).emailVerifiedAt).toBeNull();
    await harness.accounts.http.post('/api/auth/email/verify').send({ token }).expect(200);
    expect((await verified()).emailVerifiedAt).not.toBeNull();
  });

  it('signs out whoever came in with the former one', async () => {
    const parent = await harness.account(school, UserRole.PARENT);
    const { refreshToken } = await harness.accounts.login(parent.user);

    await change(parent, { email: address() }).expect(200);

    await harness.accounts.refresh(refreshToken).expect(401);
  });

  it('takes away the links that were sent to the former one', async () => {
    const created = await openTeacher(address('typo'));
    const lost = await harness.accounts.tokenMailedTo(created.email);
    const email = address('right');

    await correct(created.id, email);

    await choose(lost).expect(400);
    // Nobody has used the account yet: the welcome is sent again, with a link that works.
    await choose(await harness.accounts.tokenMailedTo(email)).expect(200);
  });

  it('shuts out the stranger who chose a password from the former one', async () => {
    const theirs = `${FIXTURE_PASSWORD}-stranger`;
    const created = await openTeacher(address('typo'));
    await choose(await harness.accounts.tokenMailedTo(created.email), theirs).expect(200);
    await signIn(created.email, theirs).expect(200);
    const email = address('right');

    await correct(created.id, email);

    await signIn(email, theirs).expect(401);
    // Whoever the account is for is welcomed, as if nobody had ever come in.
    const mine = `${FIXTURE_PASSWORD}-mine`;
    await choose(await harness.accounts.tokenMailedTo(email), mine).expect(200);
    await signIn(email, mine).expect(200);
  });

  it('leaves the password that the school gave, which no mail has ever told', async () => {
    const { id, email: former, tempPassword } = await openTeacher(address('former'));
    await signIn(former, tempPassword).expect(200);
    const email = address('new');

    await correct(id, email);

    await signIn(email, tempPassword).expect(200);
  });

  it('is written to in place of the former one, even by a mail that waits for its turn', async () => {
    const [first, moved, last] = [
      await harness.account(school, UserRole.TEACHER),
      await harness.account(school, UserRole.TEACHER),
      await harness.account(school, UserRole.TEACHER),
    ];
    // Five mails leave each second: the address changes before its turn comes.
    const list = [...Array.from({ length: 9 }, () => first.user), moved.user, last.user];
    harness.accounts.moduleRef.get(WelcomeMailService).schedule(school.id, list);
    const email = address('new');

    await correct(moved.user.id, email);

    await harness.accounts.tokenMailedTo(last.user.email);
    expect(harness.accounts.mailsTo(moved.user.email)).toEqual([]);
    expect(harness.accounts.mailsTo(email)).toHaveLength(1);
  });

  it('gets no link when it changes at the very moment one is made', async () => {
    const { user } = await harness.account(school, UserRole.TEACHER);
    const service = <T>(type: new (...args: never[]) => T) => harness.accounts.moduleRef.get(type);
    let link: Promise<string | null> | undefined;

    await service(AccountSessionsService).closeAllWith(user.id, async (tx) => {
      const owner = { id: user.id, email: user.email, tenantSlug: school.slug };
      link = service(PasswordLinksService).mintFor(owner, 60_000);
      await tx.user.update({ where: { id: user.id }, data: { email: address('new') } });
    });

    expect(await link).toBeNull();
    expect(await harness.prisma.passwordResetToken.count({ where: { userId: user.id } })).toBe(0);
  });

  it('cannot be the one of somebody else in the school', async () => {
    const [parent, teacher] = [
      await harness.account(school, UserRole.PARENT),
      await harness.account(school, UserRole.TEACHER),
    ];

    const { body } = await change(parent, { email: teacher.user.email.toUpperCase() }).expect(409);

    expect(body.code).toBe('EMAIL_ALREADY_USED');
    await signIn(parent.user.email).expect(200);
    const elsewhere = await harness.account(await harness.openSchool(), UserRole.PARENT);
    await change(parent, { email: elsewhere.user.email }).expect(200);
  });

  it('is settled by the database when two people are given the same at once', async () => {
    const people = [
      await harness.account(school, UserRole.PARENT),
      await harness.account(school, UserRole.PARENT),
    ];
    const email = address();

    const answers = await Promise.all(people.map((person) => change(person, { email })));

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(answers.find(({ status }) => status === 409)?.body.code).toBe('EMAIL_ALREADY_USED');
  });

  it('changes nothing, and sends nothing, when saved as it was', async () => {
    const parent = await harness.account(school, UserRole.PARENT);

    await change(parent, { email: ` ${parent.user.email.toUpperCase()}`.trim() }).expect(200);

    const { emailVerifiedAt } = await harness.prisma.user.findUniqueOrThrow({
      where: { id: parent.user.id },
    });
    expect(emailVerifiedAt).not.toBeNull();
    expect(harness.accounts.mailsTo(parent.user.email)).toEqual([]);
  });

  it('leaves a trace with both addresses', async () => {
    const own = await harness.openSchool();
    const director = await harness.account(own, UserRole.SCHOOL_ADMIN);
    const parent = await harness.account(own, UserRole.PARENT);
    const email = address().toLowerCase();

    await harness
      .as(director)
      .patch(`/api/users/parents/${parent.user.id}`)
      .send({ email })
      .expect(200);

    expect(await harness.traces(own, 'users.account_updated')).toMatchObject([
      {
        userId: director.user.id,
        metadata: { values: { email: { from: parent.user.email, to: email } } },
      },
    ]);
  });

  describe('gives a parent the children whose file names it', () => {
    it('when it is corrected', async () => {
      const email = address().toLowerCase();
      const child = await harness.addPupil(school, null, { parentEmail: email });
      const parent = await harness.account(school, UserRole.PARENT);
      expect(await childrenOf(parent)).toEqual([]);

      await change(parent, { email }).expect(200);

      expect(await childrenOf(parent)).toEqual([child.id]);
    });

    it('and never the child of a family whose address looks like it', async () => {
      const email = address('ben_ali').toLowerCase();
      const child = await harness.addPupil(school, null, { parentEmail: email });
      await harness.addPupil(school, null, { parentEmail: email.replace('ben_ali', 'ben.ali') });
      const parent = await harness.account(school, UserRole.PARENT);

      await change(parent, { email }).expect(200);

      expect(await childrenOf(parent)).toEqual([child.id]);
    });

    it('while a file that names the other parent stays as it is, however close', async () => {
      const email = address('ben_ali').toLowerCase();
      const parent = await harness.account(school, UserRole.PARENT, { email });
      const parentEmail = email.replace('ben_ali', 'ben.ali');
      const child = await harness.addPupil(school, null, { parentEmail });
      await harness.linkParent(parent, child);

      await change(parent, { email: address() }).expect(200);

      const file = await harness.prisma.student.findUniqueOrThrow({ where: { id: child.id } });
      expect(file.parentEmail).toBe(parentEmail);
    });

    it('and their file follows, so that nobody else is ever linked by the former one', async () => {
      const parent = await harness.account(school, UserRole.PARENT);
      const mine = await harness.addPupil(school, null, { parentEmail: parent.user.email });
      const other = await harness.addPupil(school, null, { parentEmail: parent.user.email });
      await harness.linkParent(parent, mine);
      const email = address().toLowerCase();

      await change(parent, { email }).expect(200);

      const contacts = await harness.prisma.student.findMany({
        where: { id: { in: [mine.id, other.id] } },
        select: { id: true, parentEmail: true },
      });
      expect(new Map(contacts.map((pupil) => [pupil.id, pupil.parentEmail]))).toEqual(
        // The second child was never linked to them: the direction decides about it.
        new Map([
          [mine.id, email],
          [other.id, parent.user.email],
        ]),
      );
    });

    it('when the parents come from a file', async () => {
      const email = address().toLowerCase();
      const child = await harness.addPupil(school, null, { parentEmail: email.toUpperCase() });
      const file = ['Prénom,Nom,Email', `Leïla,Ben Salem,${email}`, `Anis,Jaziri,${address()}`];

      await harness
        .as(direction)
        .post('/api/imports/parents?dryRun=false')
        .attach('file', Buffer.from(file.join('\n')), 'parents.csv')
        .expect(201);

      const links = await harness.prisma.parentStudent.findMany({
        where: { studentId: child.id },
        select: { parent: { select: { email: true } } },
      });
      expect(links).toEqual([{ parent: { email } }]);
    });

    it('or the account is not opened at all', async () => {
      const email = address().toLowerCase();
      await harness.addPupil(school, null, { parentEmail: email });
      const failing = vi
        .spyOn(harness.accounts.moduleRef.get(ParentLinksService), 'openForAddress')
        .mockRejectedValueOnce(new Error('The database went away'));

      await harness
        .as(direction)
        .post('/api/users/parents')
        .send({ email, firstName: 'Leïla', lastName: 'Ben Salem' })
        .expect(500);

      failing.mockRestore();
      expect(await harness.prisma.user.count({ where: { tenantId: school.id, email } })).toBe(0);
    });
  });
});
