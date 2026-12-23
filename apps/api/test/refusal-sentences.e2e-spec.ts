/**
 * What somebody reads when a request about a class, a pupil or a family is refused. The phone
 * app shows the sentence of the API as it is; without one, it can only say that the server
 * does not answer properly, to somebody who has just given a class the same teacher twice.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { type Class, RelationType, type Student, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const CLASS_GONE = {
  code: 'CLASS_NOT_FOUND',
  message: "Cette classe n'existe pas ou a été supprimée.",
};
const PUPIL_GONE = {
  code: 'STUDENT_NOT_FOUND',
  message: "Cet élève n'existe pas ou n'est plus dans l'établissement.",
};
const LESSON_GONE = { code: 'SLOT_NOT_FOUND', message: "Ce créneau n'existe plus." };
const LINK_GONE = {
  code: 'PARENT_RELATION_NOT_FOUND',
  message: "Ce lien entre le parent et l'élève n'existe plus.",
};
const MONDAY_LESSON = {
  dayOfWeek: 1,
  periodStart: '08:00',
  periodEnd: '09:00',
  subject: 'Français',
};

describe('Refusals about classes, pupils and families (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let schoolClass: Class;
  let pupil: Student;
  let direction: Account;
  let teacher: Account;
  let parent: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('refusal-sentences');
    school = await harness.openSchool();
    schoolClass = await harness.addClass(school);
    pupil = await harness.addPupil(school, schoolClass);
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    teacher = await harness.account(school, UserRole.TEACHER);
    parent = await harness.account(school, UserRole.PARENT);
  });

  afterAll(async () => {
    await harness.stop();
  });

  it.each([
    ['get', '/api/classes/gone', undefined, CLASS_GONE],
    ['patch', '/api/classes/gone', { name: 'CP-B' }, CLASS_GONE],
    ['delete', '/api/classes/gone', undefined, CLASS_GONE],
    ['post', '/api/classes/gone/timeslots', MONDAY_LESSON, CLASS_GONE],
    ['patch', '/api/classes/timeslots/gone', { room: 'Salle 2' }, LESSON_GONE],
    ['delete', '/api/classes/timeslots/gone', undefined, LESSON_GONE],
    ['get', '/api/students/gone', undefined, PUPIL_GONE],
    ['patch', '/api/students/gone', { firstName: 'Lina' }, PUPIL_GONE],
    ['delete', '/api/students/gone', undefined, PUPIL_GONE],
    ['patch', '/api/parent-relations/gone', { isPrimaryContact: true }, LINK_GONE],
    ['delete', '/api/parent-relations/gone', undefined, LINK_GONE],
  ] as const)('%s %s says what is not there any more', async (method, path, sent, refusal) => {
    const { body } = await harness.as(direction)[method](path).send(sent).expect(404);

    expect(body).toMatchObject(refusal);
  });

  it('says that the teacher already has the class', async () => {
    const assign = () =>
      harness
        .as(direction)
        .post(`/api/classes/${schoolClass.id}/teachers`)
        .send({ teacherUserId: teacher.user.id, subject: 'Maths' });
    await assign().expect(201);

    const { body } = await assign().expect(400);

    expect(body).toMatchObject({
      code: 'TEACHER_ALREADY_ASSIGNED',
      message: 'Cet enseignant est déjà affecté à cette classe pour cette matière.',
    });
  });

  it('says that a teacher was already taken off the class', async () => {
    const { body } = await harness.as(direction).delete('/api/classes/teachers/gone').expect(404);

    expect(body).toMatchObject({
      code: 'ASSIGNMENT_NOT_FOUND',
      message: "Cette affectation n'existe plus.",
    });
  });

  it('says that the account is closed or is not one of a teacher', async () => {
    const { body } = await harness
      .as(direction)
      .get('/api/users/teachers/gone/subjects')
      .expect(404);

    expect(body).toMatchObject({
      code: 'TEACHER_NOT_FOUND',
      message: "Cet enseignant n'existe pas ou son compte est fermé.",
    });
  });

  it('tells a parent that a pupil is not one of their children', async () => {
    const { body } = await harness.as(parent).get(`/api/students/${pupil.id}`).expect(403);

    expect(body).toMatchObject({
      code: 'STUDENT_NOT_OWNED_BY_PARENT',
      message: "Cet élève n'est pas rattaché à votre compte.",
    });
  });

  it('asks for the class of a new pupil', async () => {
    const { body } = await harness
      .as(direction)
      .post('/api/students')
      .send({
        firstName: 'Lina',
        lastName: 'Ben Salem',
        dateOfBirth: '2020-03-04',
        sex: 'F',
        parentEmail: parent.user.email,
      })
      .expect(400);

    expect(body).toMatchObject({
      code: 'CLASS_OR_CLASSROOM_REQUIRED',
      message: "Choisissez la classe de l'élève.",
    });
  });

  describe('linking a parent', () => {
    const link = (parentUserId: string, studentId: string) =>
      harness
        .as(direction)
        .post('/api/parent-relations')
        .send({ parentUserId, studentId, relationType: RelationType.MOTHER });

    it('says that the parent has no account any more', async () => {
      const { body } = await link('gone', pupil.id).expect(404);

      expect(body).toMatchObject({
        code: 'PARENT_USER_NOT_FOUND',
        message: "Ce compte parent n'existe pas ou a été désactivé.",
      });
    });

    it('says that the account is not one of a parent', async () => {
      const { body } = await link(teacher.user.id, pupil.id).expect(400);

      expect(body).toMatchObject({
        code: 'USER_NOT_PARENT_ROLE',
        message: "Ce compte n'est pas un compte parent.",
      });
    });

    it('says that the pupil is not there any more', async () => {
      const { body } = await link(parent.user.id, 'gone').expect(404);

      expect(body).toMatchObject(PUPIL_GONE);
    });
  });
});
