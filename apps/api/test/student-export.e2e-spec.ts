/**
 * Exporting a list of children: who may, what comes out, and the trace it leaves.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { type Class, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const PATH = '/api/students/export';

describe('Student export (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;
  let cpA: Class;

  beforeAll(async () => {
    harness = await SchoolHarness.start('student-export');
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    cpA = await harness.addClass(school);
  });

  afterAll(async () => {
    await harness.stop();
  });

  it('gives the chosen pupils, by name, and says who took them', async () => {
    const parentEmail = harness.accounts.email('mother');
    const zied = await harness.addPupil(school, cpA, { firstName: 'Zied', lastName: 'Zribi' });
    const lina = await harness.addPupil(school, cpA, {
      firstName: 'Lina',
      lastName: 'Ayari',
      parentEmail,
      medicalNotes: 'Allergie aux arachides',
      addressLine: '12 rue des Jasmins',
    });
    await harness.addPupil(school, cpA, { firstName: 'Pas', lastName: 'Choisi' });

    const { body } = await harness
      .as(direction)
      .post(PATH)
      .send({ studentIds: [zied.id, lina.id, lina.id] })
      .expect(200);

    expect(body.items).toEqual([
      {
        lastName: 'Ayari',
        firstName: 'Lina',
        classroom: 'CP-A',
        parentEmail,
        dateOfBirth: '2018-02-03',
      },
      {
        lastName: 'Zribi',
        firstName: 'Zied',
        classroom: 'CP-A',
        parentEmail: '',
        dateOfBirth: '2018-02-03',
      },
    ]);

    const traces = await harness.traces(school, 'student.');
    expect(traces).toMatchObject([
      {
        action: 'student.exported',
        userId: direction.user.id,
        metadata: {
          count: 2,
          columns: ['lastName', 'firstName', 'classroom', 'parentEmail', 'dateOfBirth'],
          studentIds: [lina.id, zied.id],
        },
      },
    ]);
    expect(JSON.stringify(traces[0]?.metadata)).not.toMatch(/Lina|Ayari|@/);
  });

  it('never hands out the pupils of another school', async () => {
    const elsewhere = await harness.openSchool();
    const stranger = await harness.addPupil(elsewhere, null, { lastName: 'Ailleurs' });

    const { body } = await harness
      .as(direction)
      .post(PATH)
      .send({ studentIds: [stranger.id] })
      .expect(200);

    expect(body.items).toEqual([]);
    expect(await harness.traces(school, 'student.exported')).toEqual([]);
    expect(await harness.traces(elsewhere, 'student.exported')).toEqual([]);
  });

  it.each([UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT])(
    'is refused to a %s',
    async (role) => {
      const account = await harness.account(school, role);
      const pupil = await harness.addPupil(school, cpA);

      await harness
        .as(account)
        .post(PATH)
        .send({ studentIds: [pupil.id] })
        .expect(403);
    },
  );

  it.each([
    ['nobody', []],
    ['more than a thousand pupils', Array.from({ length: 1001 }, (_, i) => `id-${i}`)],
    ['something else than ids', [{ contains: '' }]],
  ])('refuses %s', async (_case, studentIds) => {
    await harness.as(direction).post(PATH).send({ studentIds }).expect(400);
  });
});
