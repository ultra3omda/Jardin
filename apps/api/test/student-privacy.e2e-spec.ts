/**
 * What each person reads of a pupil. Lists feed tables and pickers: they never
 * carry medical notes, the address or the previous schooling, whoever asks. The
 * file gives them to the direction, the staff and the child's own parents; a
 * teacher reads the medical notes of the pupils they teach, and nothing of
 * where the family lives or how to write to it.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { type Class, type Student, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const MEDICAL_NOTES = 'Allergie aux arachides';
const PRIVATE_FIELDS = {
  addressLine: '12 rue des Orangers',
  city: 'La Marsa',
  postalCode: '2070',
  country: 'TN',
  previousSchooling: 'Jardin d’enfants',
};
const PRIVATE_KEYS = Object.keys(PRIVATE_FIELDS);

describe('Privacy of the pupil files (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let taughtClass: Class;
  let taught: Student;
  let untaught: Student;
  let unassigned: Student;
  let direction: Account;
  let staff: Account;
  let teacher: Account;
  let parent: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('student-privacy');
    school = await harness.openSchool();
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    staff = await harness.account(school, UserRole.STAFF);
    teacher = await harness.account(school, UserRole.TEACHER);
    parent = await harness.account(school, UserRole.PARENT);

    taughtClass = await harness.addClass(school, { name: 'CP-A' });
    const otherClass = await harness.addClass(school, { name: 'CP-B' });
    await harness.assignTeacher(teacher, taughtClass);
    const file = {
      ...PRIVATE_FIELDS,
      medicalNotes: MEDICAL_NOTES,
      parentEmail: 'family@example.tn',
    };
    taught = await harness.addPupil(school, taughtClass, file);
    untaught = await harness.addPupil(school, otherClass, file);
    unassigned = await harness.addPupil(school, null, file);
    await harness.linkParent(parent, taught);
  });

  afterAll(async () => {
    await harness.stop();
  });

  it.each(['direction', 'staff', 'teacher', 'parent'] as const)(
    'keeps medical notes, address and previous schooling out of the list read by the %s',
    async (who) => {
      const { body } = await harness.as(people()[who]).get('/api/students').expect(200);

      expect(body.items.length).toBeGreaterThan(0);
      for (const item of body.items as object[]) {
        for (const key of [...PRIVATE_KEYS, 'medicalNotes']) expect(item).not.toHaveProperty(key);
      }
      expect(JSON.stringify(body)).not.toContain(MEDICAL_NOTES);
    },
  );

  it('gives the contact address in the list to the direction and the staff, not to a teacher', async () => {
    const contacts = async (reader: Account): Promise<unknown[]> => {
      const { body } = await harness.as(reader).get('/api/students').expect(200);
      return (body.items as { parentEmail?: string }[]).map((item) => item.parentEmail);
    };

    expect(new Set(await contacts(direction))).toEqual(new Set(['family@example.tn']));
    expect(new Set(await contacts(staff))).toEqual(new Set(['family@example.tn']));
    expect(new Set(await contacts(teacher))).toEqual(new Set([undefined]));
  });

  it.each(['direction', 'staff', 'parent'] as const)(
    'gives the whole file to the %s',
    async (who) => {
      const { body } = await harness
        .as(people()[who])
        .get(`/api/students/${taught.id}`)
        .expect(200);

      expect(body).toMatchObject({
        ...PRIVATE_FIELDS,
        medicalNotes: MEDICAL_NOTES,
        parentEmail: 'family@example.tn',
      });
    },
  );

  it('gives a teacher the medical notes of a pupil they teach, but not the family details', async () => {
    const { body } = await harness.as(teacher).get(`/api/students/${taught.id}`).expect(200);

    expect(body.medicalNotes).toBe(MEDICAL_NOTES);
    for (const key of [...PRIVATE_KEYS, 'parentEmail']) expect(body).not.toHaveProperty(key);
  });

  it('gives a teacher no medical note of a pupil of another class, or of no class', async () => {
    for (const pupil of [untaught, unassigned]) {
      const { body } = await harness.as(teacher).get(`/api/students/${pupil.id}`).expect(200);

      expect(body).toMatchObject({ id: pupil.id, firstName: 'Adam', lastName: 'Ben Salem' });
      for (const key of [...PRIVATE_KEYS, 'parentEmail', 'medicalNotes']) {
        expect(body).not.toHaveProperty(key);
      }
    }
  });

  it('stops giving the medical notes once the teacher no longer has the class', async () => {
    const substitute = await harness.account(school, UserRole.TEACHER);
    await harness.assignTeacher(substitute, taughtClass, 'Remplacement');
    const read = () => harness.as(substitute).get(`/api/students/${taught.id}`).expect(200);
    expect((await read()).body.medicalNotes).toBe(MEDICAL_NOTES);

    await harness.prisma.classTeacher.deleteMany({
      where: { tenantId: school.id, teacherUserId: substitute.user.id },
    });

    expect((await read()).body).not.toHaveProperty('medicalNotes');
  });

  /** Read when the test runs: the accounts do not exist yet when the table is built. */
  function people() {
    return { direction, staff, teacher, parent };
  }
});
