/**
 * Correcting a pupil's file: which class they are in, what can be emptied, who
 * has left the school, and what removing a pupil means.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { currentSchoolYear, schoolYearFrom } from '@ecole-saas/shared';
import {
  type Class,
  Sex,
  type Student,
  StudentStatus,
  type Tenant,
  UserRole,
} from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { R2Service } from '../src/common/r2/r2.service';
import { type Account, SchoolHarness } from './support/school-harness';

const THIS_YEAR = currentSchoolYear();
const NEXT_YEAR = schoolYearFrom(THIS_YEAR, 1);
const LAST_YEAR = schoolYearFrom(THIS_YEAR, -1);

describe('Pupil files (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;
  let cpA: Class;
  let cpB: Class;

  beforeAll(async () => {
    harness = await SchoolHarness.start('student-files');
    vi.spyOn(harness.accounts.moduleRef.get(R2Service), 'signedPutUrl').mockResolvedValue(
      'https://storage.example.test/signed',
    );
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    cpA = await harness.addClass(school, { name: 'CP-A' });
    cpB = await harness.addClass(school, { name: 'CP-B' });
  });

  afterAll(async () => {
    await harness.stop();
  });

  describe('class of a pupil', () => {
    it('moves the pupil and copies the name of the class', async () => {
      const pupil = await harness.addPupil(school, cpA);

      const { body } = await patch(pupil, { classId: cpB.id }).expect(200);

      expect(body).toMatchObject({ classId: cpB.id, classroom: 'CP-B', class: { name: 'CP-B' } });
    });

    it('takes the pupil out of their class', async () => {
      const pupil = await harness.addPupil(school, cpA);

      const { body } = await patch(pupil, { classId: null }).expect(200);

      expect(body).toMatchObject({ classId: null, classroom: '', class: null });
      expect(await namesIn({ classId: cpA.id })).toEqual([]);
      expect(await namesIn({ classId: 'none' })).toEqual(['Adam']);
    });

    it('leaves a pupil without a class alone when the old class name is sent back', async () => {
      const pupil = await harness.addPupil(school, null, { classroom: 'CP-A' });

      const { body } = await patch(pupil, { lastName: 'Corrigé', classroom: 'CP-A' }).expect(200);

      expect(body).toMatchObject({ lastName: 'Corrigé', classId: null });
    });

    it('finds a class by name in the current year, even when next year has the same one', async () => {
      await harness.addClass(school, { name: 'CP-A', schoolYear: NEXT_YEAR });
      const pupil = await harness.addPupil(school, cpB);

      const { body } = await patch(pupil, { classroom: ' cp-a ' }).expect(200);

      expect(body).toMatchObject({ classId: cpA.id, classroom: 'CP-A' });
    });

    it('refuses a class it does not know instead of leaving the pupil without one', async () => {
      const pupil = await harness.addPupil(school, cpA);
      await harness.addClass(school, { name: 'CP-Z', schoolYear: NEXT_YEAR });

      for (const change of [
        { classroom: 'CP-Z' },
        { classroom: 'Inconnue' },
        { classId: 'nope' },
      ]) {
        const { body } = await patch(pupil, change).expect(400);
        expect(body).toMatchObject({ code: 'CLASS_NOT_FOUND' });
        expect(body.message).toMatch(/classe/i);
      }
      expect((await reload(pupil)).classId).toBe(cpA.id);
    });

    it('refuses to create a pupil in a class it does not know', async () => {
      const parent = await harness.account(school, UserRole.PARENT);

      const { body } = await harness
        .as(direction)
        .post('/api/students')
        .send({
          firstName: 'Yasmine',
          lastName: 'Ben Salem',
          dateOfBirth: '2019-04-12',
          sex: Sex.F,
          classroom: 'Inconnue',
          parentEmail: parent.user.email,
        })
        .expect(400);

      expect(body).toMatchObject({ code: 'CLASS_NOT_FOUND' });
      expect(await harness.prisma.student.count({ where: { tenantId: school.id } })).toBe(0);
    });

    it('lists the pupils of the class of that name when only the name is known', async () => {
      await harness.addPupil(school, cpA, { firstName: 'Inès' });
      await harness.addPupil(school, null, { firstName: 'Ancien', classroom: 'CP-A' });

      expect(await namesIn({ classroom: 'CP-A' })).toEqual(['Inès']);
      expect(await namesIn({ classroom: 'Inconnue' })).toEqual([]);
    });
  });

  describe('photo of a pupil', () => {
    const openPhoto = async ({ id }: Student): Promise<string> => {
      const { body } = await harness
        .as(direction)
        .post(`/api/students/${id}/photo-upload-url`)
        .send({ contentType: 'image/jpeg', size: 184_320 })
        .expect(200);
      return body.finalUrl;
    };

    it('is kept once sent to the place opened for this pupil', async () => {
      const pupil = await harness.addPupil(school, cpA);
      const photoUrl = await openPhoto(pupil);

      await patch(pupil, { photoUrl }).expect(200);

      expect((await reload(pupil)).photoUrl).toBe(photoUrl);
    });

    it('is refused from anywhere else, and the one already there stays', async () => {
      const present = 'https://assets.example.test/adam.jpg';
      const pupil = await harness.addPupil(school, cpA, { photoUrl: present });
      const classmate = await harness.addPupil(school, cpA);

      for (const photoUrl of [
        'https://tracker.example.test/adam.jpg',
        'http://127.0.0.1:4000/health',
        await openPhoto(classmate),
      ]) {
        const { body } = await patch(pupil, { photoUrl }).expect(400);
        expect(body).toMatchObject({ code: 'PHOTO_URL_FORBIDDEN' });
      }
      await patch(pupil, { photoUrl: present, city: 'Tunis' }).expect(200);

      expect(await reload(pupil)).toMatchObject({ photoUrl: present, city: 'Tunis' });
    });

    it('waits for the pupil: a new file takes none', async () => {
      const parent = await harness.account(school, UserRole.PARENT);

      await harness
        .as(direction)
        .post('/api/students')
        .send({
          firstName: 'Yasmine',
          lastName: 'Ben Salem',
          dateOfBirth: '2019-04-12',
          sex: Sex.F,
          classId: cpA.id,
          parentEmail: parent.user.email,
          photoUrl: 'https://tracker.example.test/yasmine.jpg',
        })
        .expect(400);

      expect(await harness.prisma.student.count({ where: { tenantId: school.id } })).toBe(0);
    });
  });

  describe('fields of the file', () => {
    it('empties what can be empty', async () => {
      const pupil = await harness.addPupil(school, cpA, {
        nationality: 'TN',
        previousSchooling: 'Crèche',
        addressLine: '12 rue des Orangers',
        city: 'La Marsa',
        postalCode: '2070',
        motherTongue: 'ar',
        medicalNotes: 'Asthme',
        photoUrl: 'https://assets.example.test/adam.jpg',
      });
      const emptied = {
        nationality: null,
        previousSchooling: null,
        addressLine: null,
        city: null,
        postalCode: null,
        country: null,
        motherTongue: null,
        medicalNotes: null,
        photoUrl: null,
      };

      const { body } = await patch(pupil, emptied).expect(200);

      expect(body).toMatchObject(emptied);
    });

    it('stores nothing rather than a blank text', async () => {
      const pupil = await harness.addPupil(school, cpA, { medicalNotes: 'Asthme', city: 'Tunis' });

      const { body } = await patch(pupil, { medicalNotes: '  ', city: '' }).expect(200);

      expect(body).toMatchObject({ medicalNotes: null, city: null });
    });

    it.each([
      'firstName',
      'lastName',
      'dateOfBirth',
      'sex',
      'parentEmail',
      'classroom',
      'enrollmentDate',
      'siblingsCount',
      'status',
    ])('refuses to empty %s', async (field) => {
      const pupil = await harness.addPupil(school, cpA);

      await patch(pupil, { [field]: null }).expect(400);

      expect(await reload(pupil)).toEqual(pupil);
    });

    it.each(['2018-02-31', '2018-13-05', '05/13/2018'])(
      'refuses the impossible date %s',
      async (date) => {
        const pupil = await harness.addPupil(school, cpA);

        await patch(pupil, { dateOfBirth: date }).expect(400);
        await patch(pupil, { enrollmentDate: date }).expect(400);
      },
    );

    it('keeps no trace of an update that changes nothing', async () => {
      const pupil = await harness.addPupil(school, cpA, { city: 'Tunis' });

      await patch(pupil, { firstName: 'Adam', classId: cpA.id, city: 'Tunis' }).expect(200);
      await patch(pupil, { firstName: 'Adem' }).expect(200);

      expect(await harness.traces(school, 'student.')).toMatchObject([
        {
          metadata: { fields: ['firstName'], values: { firstName: { from: 'Adam', to: 'Adem' } } },
        },
      ]);
    });
  });

  describe('pupils who left', () => {
    it('leaves them out of the list, unless asked for', async () => {
      await harness.addPupil(school, cpA, { firstName: 'Inès' });
      await harness.addPupil(school, null, { firstName: 'Diplômé', status: StudentStatus.ALUMNI });

      expect(await namesIn({})).toEqual(['Inès']);
      expect(await namesIn({ status: 'ACTIVE' })).toEqual(['Inès']);
      expect(await namesIn({ status: 'ALUMNI' })).toEqual(['Diplômé']);
      const { body } = await harness.as(direction).get('/api/students?status=ALUMNI').expect(200);
      expect(body.items[0]).toMatchObject({ status: 'ALUMNI' });
      await harness.as(direction).get('/api/students?status=GONE').expect(400);
    });

    it('still shows a parent their child who left', async () => {
      const parent = await harness.account(school, UserRole.PARENT);
      const child = await harness.addPupil(school, null, { status: StudentStatus.ALUMNI });
      await harness.linkParent(parent, child);

      const { body } = await harness.as(parent).get('/api/students').expect(200);

      expect(body.total).toBe(1);
      await harness.as(parent).get(`/api/students/${child.id}`).expect(200);
    });

    it('marks a pupil as gone, and takes them back when they get a class again', async () => {
      const pupil = await harness.addPupil(school, cpA);

      const gone = await patch(pupil, { status: 'ALUMNI' }).expect(200);
      expect(gone.body).toMatchObject({ status: 'ALUMNI', classId: null, classroom: '' });

      const back = await patch(pupil, { classId: cpB.id }).expect(200);
      expect(back.body).toMatchObject({ status: 'ACTIVE', classId: cpB.id });
      expect(await namesIn({ classId: cpB.id })).toEqual(['Adam']);
    });
  });

  describe('archived pupils', () => {
    it('gives back an archived pupil with their class, their parents and their history', async () => {
      const parent = await harness.account(school, UserRole.PARENT);
      const pupil = await harness.addPupil(school, cpA, { medicalNotes: 'Asthme' });
      await harness.linkParent(parent, pupil);

      await harness.as(direction).delete(`/api/students/${pupil.id}`).expect(204);
      expect(await namesIn({})).toEqual([]);
      expect(await namesIn({ status: 'ARCHIVED' })).toEqual(['Adam']);
      const file = await harness.as(direction).get(`/api/students/${pupil.id}`).expect(200);
      expect(file.body.archivedAt).toEqual(expect.any(String));
      await harness.as(parent).get(`/api/students/${pupil.id}`).expect(404);

      const { body } = await harness
        .as(direction)
        .post(`/api/students/${pupil.id}/restore`)
        .expect(200);

      expect(body).toMatchObject({ classId: cpA.id, medicalNotes: 'Asthme', archivedAt: null });
      expect(await namesIn({})).toEqual(['Adam']);
      await harness.as(parent).get(`/api/students/${pupil.id}`).expect(200);
      expect((await harness.traces(school, 'student.')).map((trace) => trace.action)).toEqual([
        'student.deleted',
        'student.restored',
      ]);
    });

    it('does not put a pupil back in a class deleted in the meantime', async () => {
      const pupil = await harness.addPupil(school, cpA);
      await harness.as(direction).delete(`/api/students/${pupil.id}`).expect(204);
      await harness.prisma.class.update({
        where: { id: cpA.id },
        data: { deletedAt: new Date() },
      });

      const { body } = await harness
        .as(direction)
        .post(`/api/students/${pupil.id}/restore`)
        .expect(200);

      expect(body).toMatchObject({ classId: null, classroom: '' });
    });

    it('does not put a pupil back in the class they had another year', async () => {
      const former = await harness.addClass(school, { name: 'GS-A', schoolYear: LAST_YEAR });
      const pupil = await harness.addPupil(school, former, { deletedAt: new Date() });

      const { body } = await harness
        .as(direction)
        .post(`/api/students/${pupil.id}/restore`)
        .expect(200);

      expect(body).toMatchObject({ classId: null, classroom: '', archivedAt: null });
    });

    it('waits in that class with the others until they are all moved up', async () => {
      const former = await harness.addClass(school, { name: 'GS-A', schoolYear: LAST_YEAR });
      await harness.addPupil(school, former);
      const pupil = await harness.addPupil(school, former, { deletedAt: new Date() });

      const { body } = await harness
        .as(direction)
        .post(`/api/students/${pupil.id}/restore`)
        .expect(200);

      expect(body).toMatchObject({ classId: former.id, classroom: 'GS-A' });
    });

    it('answers 404 for a pupil who is not archived, or who belongs to another school', async () => {
      const present = await harness.addPupil(school, cpA);
      const elsewhere = await harness.openSchool();
      const foreign = await harness.addPupil(elsewhere, null, { deletedAt: new Date() });

      for (const { id } of [present, foreign]) {
        const { body } = await harness
          .as(direction)
          .post(`/api/students/${id}/restore`)
          .expect(404);
        expect(body).toMatchObject({ code: 'STUDENT_NOT_FOUND' });
      }
      expect((await reload(foreign)).deletedAt).not.toBeNull();
    });

    it.each([UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT])(
      'keeps the archive for the direction: refused to a %s',
      async (role) => {
        const reader = await harness.account(school, role);
        const pupil = await harness.addPupil(school, cpA, { deletedAt: new Date() });

        await harness.as(reader).get('/api/students?status=ARCHIVED').expect(403);
        await harness.as(reader).get(`/api/students/${pupil.id}`).expect(404);
        await harness.as(reader).post(`/api/students/${pupil.id}/restore`).expect(403);
      },
    );
  });

  // ── Helpers ────────────────────────────────────────────────────────────────

  function patch(pupil: Student, change: object) {
    return harness.as(direction).patch(`/api/students/${pupil.id}`).send(change);
  }

  async function namesIn(query: Record<string, string>): Promise<string[]> {
    const { body } = await harness.as(direction).get('/api/students').query(query).expect(200);
    return (body.items as { firstName: string }[]).map((item) => item.firstName);
  }

  function reload(pupil: Student): Promise<Student> {
    return harness.prisma.student.findUniqueOrThrow({ where: { id: pupil.id } });
  }
});
