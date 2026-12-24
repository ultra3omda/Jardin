/**
 * Who opened, renamed or reassigned the account of a teacher, an employee or a
 * parent. Closing and reopening are covered with the accounts themselves.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import { type Subject, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const ROUTES = [
  ['teachers', UserRole.TEACHER],
  ['staff', UserRole.STAFF],
  ['parents', UserRole.PARENT],
] as const;

describe('Traces of the school accounts (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('staff-traces');
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
  });

  afterAll(async () => {
    await harness.stop();
  });

  it.each(ROUTES)('says who opened an account through /users/%s', async (path, role) => {
    const { body } = await harness
      .as(direction)
      .post(`/api/users/${path}`)
      .send({ firstName: 'Sami', lastName: 'Bouazizi', email: harness.accounts.email('sami') })
      .expect(201);

    const traces = await harness.traces(school, 'users.');
    expect(traces).toMatchObject([
      {
        action: 'users.account_opened',
        userId: direction.user.id,
        metadata: { accountId: body.id, role },
      },
    ]);
    const kept = JSON.stringify(traces[0]?.metadata);
    expect(body.tempPassword).toBeTruthy();
    expect(kept).not.toContain(body.tempPassword);
    expect(kept).not.toContain('@');
  });

  it.each(ROUTES)('says who renamed an account through /users/%s', async (path, role) => {
    const { user } = await harness.account(school, role, {
      firstName: 'Sami',
      lastName: 'Ben Ali',
    });

    await harness
      .as(direction)
      .patch(`/api/users/${path}/${user.id}`)
      .send({ firstName: 'Sami', lastName: 'Bouazizi' })
      .expect(200);

    expect(await harness.traces(school, 'users.')).toMatchObject([
      {
        action: 'users.account_updated',
        userId: direction.user.id,
        metadata: {
          accountId: user.id,
          role,
          fields: ['lastName'],
          values: { lastName: { from: 'Ben Ali', to: 'Bouazizi' } },
        },
      },
    ]);
  });

  it('names a phone number that changed, without keeping it', async () => {
    const { user } = await harness.account(school, UserRole.PARENT);

    await harness
      .as(direction)
      .patch(`/api/users/parents/${user.id}`)
      .send({ phone: '+216 20 000 000' })
      .expect(200);

    const [trace] = await harness.traces(school, 'users.');
    expect(trace?.metadata).toMatchObject({ fields: ['phone'], values: {} });
  });

  it('keeps no trace of a form saved without a change', async () => {
    const { user } = await harness.account(school, UserRole.TEACHER, { firstName: 'Sami' });

    await harness
      .as(direction)
      .patch(`/api/users/teachers/${user.id}`)
      .send({ firstName: 'Sami' })
      .expect(200);

    expect(await harness.traces(school, 'users.')).toEqual([]);
  });

  it('says which subjects a teacher had and got', async () => {
    const teacher = await harness.account(school, UserRole.TEACHER);
    const [french, maths] = [await addSubject('Français'), await addSubject('Mathématiques')];
    const save = (subjectIds: string[]) =>
      harness
        .as(direction)
        .patch(`/api/users/teachers/${teacher.user.id}/subjects`)
        .send({ subjectIds })
        .expect(200);

    await save([french.id]);
    await save([french.id]);
    await save([maths.id]);

    const traces = await harness.traces(school, 'users.');
    expect(traces.map(({ action, userId, metadata }) => ({ action, userId, metadata }))).toEqual([
      {
        action: 'users.subjects_changed',
        userId: direction.user.id,
        metadata: { accountId: teacher.user.id, before: [], after: [french.id] },
      },
      {
        action: 'users.subjects_changed',
        userId: direction.user.id,
        metadata: { accountId: teacher.user.id, before: [french.id], after: [maths.id] },
      },
    ]);
  });

  it('forgets a subject deleted since, instead of blocking the form', async () => {
    const teacher = await harness.account(school, UserRole.TEACHER);
    const [kept, deleted] = [await addSubject('Français'), await addSubject('Dessin')];
    const path = `/api/users/teachers/${teacher.user.id}/subjects`;
    const admin = harness.as(direction);
    await admin
      .patch(path)
      .send({ subjectIds: [kept.id, deleted.id] })
      .expect(200);
    await harness.prisma.subject.update({
      where: { id: deleted.id },
      data: { deletedAt: new Date() },
    });

    const { body } = await admin.get(path).expect(200);
    const subjectIds = body.items.map((item: { subjectId: string }) => item.subjectId);
    expect(subjectIds).toEqual([kept.id]);
    await admin.patch(path).send({ subjectIds }).expect(200);
  });

  function addSubject(name: string): Promise<Subject> {
    return harness.prisma.subject.create({
      data: { id: createId(), tenantId: school.id, name, coefficient: 1 },
    });
  }
});
