/**
 * Daily journal e2e: the entry of a child is completed through the day, a whole
 * group is filled in one go, and the parents are told once.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { UserRole, type Class, type Student, type User } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { DailyLogResponseDto } from '../src/journal/dto/journal.dto';
import { AccountsHarness } from './support/accounts-harness';
import { as, ClassroomFixtures } from './support/classroom-fixtures';
import { dayFromToday, isoDay } from './support/gradebook';

describe('Daily journal through the day (e2e)', () => {
  let harness: AccountsHarness;
  let school: ClassroomFixtures;
  let otherSchool: ClassroomFixtures;

  let teacher: User;
  let assistant: User;
  let mother: User;
  let teacherToken: string;
  let assistantToken: string;

  let nursery: Class;
  let aziz: Student;
  let lina: Student;

  /** Each test works on its own day, so that none sees the entries of another. */
  let day: string;
  let dayNumber = 0;

  beforeAll(async () => {
    harness = await AccountsHarness.start('journal-days');
    school = new ClassroomFixtures(harness, (await harness.createSchool()).id);
    otherSchool = new ClassroomFixtures(harness, (await harness.createSchool()).id);
    teacher = await harness.createAccount(school.tenantId, UserRole.TEACHER);
    assistant = await harness.createAccount(school.tenantId, UserRole.TEACHER);
    mother = await harness.createAccount(school.tenantId, UserRole.PARENT);
    teacherToken = (await harness.login(teacher)).accessToken;
    assistantToken = (await harness.login(assistant)).accessToken;

    nursery = await school.createClass('Petite section');
    aziz = await school.createPupil(nursery, { firstName: 'Aziz', lastName: 'Ayari' });
    lina = await school.createPupil(nursery, { firstName: 'Lina', lastName: 'Bouzid' });
    await school.linkParent(mother.id, lina.id);
  });

  beforeEach(() => {
    dayNumber += 1;
    day = `2026-10-${String(dayNumber).padStart(2, '0')}`;
  });

  afterAll(async () => {
    await school.removePupils();
    await harness.stop();
  });

  const write = (entry: object, token = teacherToken) =>
    as(token, harness.http.post('/api/journal')).send({ date: day, ...entry });

  const fillGroup = (entries: object[], body: object = {}) =>
    as(teacherToken, harness.http.post('/api/journal/bulk')).send({
      classId: nursery.id,
      date: day,
      entries,
      ...body,
    });

  const list = async (query: Record<string, string | number>, token = teacherToken) => {
    const res = await as(token, harness.http.get('/api/journal')).query(query).expect(200);
    return res.body as { items: DailyLogResponseDto[]; total: number };
  };

  const traceOf = (action: string, entryId: string) =>
    harness.prisma.auditLog.findFirst({
      where: {
        tenantId: school.tenantId,
        action,
        metadata: { path: ['entries', '0', 'entryId'], equals: entryId },
      },
      orderBy: { createdAt: 'desc' },
    });

  it('tells nothing of a day that has not come', async () => {
    const date = isoDay(dayFromToday(2));

    const one = await write({ studentId: aziz.id, meals: 'Tout mangé', date });
    const group = await fillGroup([{ studentId: aziz.id, meals: 'Tout mangé' }], { date });

    expect([one.status, one.body.code]).toEqual([400, 'DAY_TO_COME']);
    expect([group.status, group.body.code]).toEqual([400, 'DAY_TO_COME']);
    expect((await list({ date })).total).toBe(0);
  });

  it('completes the entry of the day, and erases nothing that is left empty', async () => {
    const lunch = await write({ studentId: aziz.id, meals: 'La moitié', mood: 'CALM' }).expect(201);

    const nap = await write({ studentId: aziz.id, nap: '13h - 14h30', meals: '' }).expect(201);

    expect(nap.body).toMatchObject({
      id: lunch.body.id,
      meals: 'La moitié',
      mood: 'CALM',
      nap: '13h - 14h30',
    });
    expect((await list({ date: day })).total).toBe(1);
  });

  it('keeps what two people write at the same moment', async () => {
    const answers = await Promise.all([
      write({ studentId: aziz.id, meals: 'Tout mangé' }),
      write({ studentId: aziz.id, nap: '1 h' }, assistantToken),
    ]);

    expect(answers.map((res) => res.status)).toEqual([201, 201]);
    expect((await list({ date: day })).items).toEqual([
      expect.objectContaining({ meals: 'Tout mangé', nap: '1 h' }),
    ]);
  });

  it('starts afresh after a deletion: an entry typed on the wrong child does not come back', async () => {
    const mistake = await write({ studentId: aziz.id, generalNote: 'Pour un autre enfant' });
    await as(teacherToken, harness.http.delete(`/api/journal/${mistake.body.id}`)).expect(204);

    const again = await write({ studentId: aziz.id, meals: 'Tout mangé' }, assistantToken);

    expect(again.status).toBe(201);
    expect(again.body).toMatchObject({
      meals: 'Tout mangé',
      generalNote: null,
      authorId: assistant.id,
    });
  });

  it('corrects one entry, a field sent empty being erased', async () => {
    const { body } = await write({ studentId: aziz.id, meals: 'Rien', generalNote: 'À relire' });

    const res = await as(assistantToken, harness.http.patch(`/api/journal/${body.id}`))
      .send({ meals: 'Tout mangé', generalNote: '' })
      .expect(200);

    expect(res.body).toMatchObject({ meals: 'Tout mangé', generalNote: null });
  });

  it('says who changed or removed the entry of a colleague, without copying its words', async () => {
    const { body } = await write({ studentId: aziz.id, generalNote: 'A pleuré ce matin' });
    const entry = `/api/journal/${body.id}`;

    await as(assistantToken, harness.http.patch(entry)).send({ generalNote: 'Belle matinée' });
    await as(assistantToken, harness.http.delete(entry)).expect(204);

    const updated = await traceOf('journal.updated', body.id);
    expect(updated).toMatchObject({
      userId: assistant.id,
      metadata: {
        date: day,
        entries: [
          {
            entryId: body.id,
            studentId: aziz.id,
            originalAuthorId: teacher.id,
            fields: ['generalNote'],
          },
        ],
      },
    });
    expect(JSON.stringify(updated)).not.toContain('Belle matinée');
    expect(await traceOf('journal.deleted', body.id)).toMatchObject({ userId: assistant.id });
  });

  describe('for a whole group', () => {
    it('fills every child in one go, and keeps what was already written for one of them', async () => {
      await write({ studentId: aziz.id, generalNote: 'A offert un dessin' }).expect(201);

      const res = await fillGroup([
        { studentId: aziz.id, meals: 'Tout mangé', nap: '1 h' },
        { studentId: lina.id, meals: 'La moitié', nap: '1 h' },
      ]).expect(201);

      expect(res.body.total).toBe(2);
      expect((await list({ date: day, classId: nursery.id })).items).toEqual([
        expect.objectContaining({
          studentId: aziz.id,
          meals: 'Tout mangé',
          generalNote: 'A offert un dessin',
        }),
        expect.objectContaining({ studentId: lina.id, meals: 'La moitié', nap: '1 h' }),
      ]);
    });

    it('erases what is sent empty, and leaves alone what is not sent', async () => {
      await write({ studentId: aziz.id, meals: 'Rien', nap: '1 h', generalNote: 'Fatigué' });

      await fillGroup([{ studentId: aziz.id, meals: null, nap: '2 h' }]).expect(201);

      expect((await list({ date: day })).items).toEqual([
        expect.objectContaining({ meals: null, nap: '2 h', generalNote: 'Fatigué' }),
      ]);
    });

    it('creates nothing for a child about whom nothing is said', async () => {
      await fillGroup([
        { studentId: aziz.id, meals: 'Tout mangé' },
        { studentId: lina.id, meals: '  ' },
      ]).expect(201);

      expect((await list({ date: day })).items.map((e) => e.studentId)).toEqual([aziz.id]);
    });

    it('refuses the whole group when a child is not in the class, or not in the school', async () => {
      const otherClass = await school.createClass('Moyenne section');
      const elsewhere = await school.createPupil(otherClass);
      const foreignClass = await otherSchool.createClass('Petite section');
      const foreigner = await otherSchool.createPupil(foreignClass);

      for (const { id } of [elsewhere, foreigner]) {
        const res = await fillGroup([
          { studentId: aziz.id, meals: 'Tout mangé' },
          { studentId: id, meals: 'Tout mangé' },
        ]).expect(400);
        expect(res.body.code).toBe('STUDENT_NOT_IN_CLASS');
      }
      await fillGroup([{ studentId: aziz.id, nap: '1 h' }], { classId: foreignClass.id }).expect(
        404,
      );
      expect((await list({ date: day })).total).toBe(0);
    });

    it('is not open to parents', async () => {
      const token = (await harness.login(mother)).accessToken;
      await as(token, harness.http.post('/api/journal/bulk'))
        .send({ classId: nursery.id, date: day, entries: [{ studentId: lina.id, nap: '1 h' }] })
        .expect(403);
    });
  });

  it('is read by day and by class, page after page, with the total', async () => {
    const otherClass = await school.createClass(`Grande section ${day}`);
    const elsewhere = await school.createPupil(otherClass);
    await write({ studentId: elsewhere.id, meals: 'Tout mangé' });
    await write({ studentId: lina.id, meals: 'Tout mangé' });
    await write({ studentId: aziz.id, meals: 'Tout mangé' });

    const pages = [1, 2].map((page) => list({ date: day, classId: nursery.id, page, pageSize: 1 }));

    const [first, second] = await Promise.all(pages);
    expect(first).toMatchObject({ total: 2, items: [{ studentId: aziz.id }] });
    expect(second).toMatchObject({ total: 2, items: [{ studentId: lina.id }] });
  });

  it('asks for something to say about the day', async () => {
    const res = await write({ studentId: aziz.id, meals: ' ' }).expect(400);

    expect(res.body).toMatchObject({ code: 'JOURNAL_ENTRY_EMPTY', message: expect.any(String) });
    expect((await list({ date: day })).total).toBe(0);
  });

  it('refuses a day that does not exist', async () => {
    await write({ studentId: aziz.id, date: '2026-02-30', nap: '1 h' }).expect(400);
    await as(teacherToken, harness.http.get('/api/journal')).query({ date: 'demain' }).expect(400);
  });

  it('accepts as a photo only a file sent to the storage of this school', async () => {
    const forbidden = [
      'http://127.0.0.1:4000/health',
      '/etc/hostname',
      'https://pictures.example.test/tracker.png',
      `r2://ecole-saas-tenant-assets/journal/${otherSchool.tenantId}/abc123.jpg`,
    ];
    for (const photoUrl of forbidden) {
      const res = await write({ studentId: aziz.id, photoUrl }).expect(400);
      expect(res.body.code).toBe('PHOTO_URL_FORBIDDEN');
    }

    const photoUrl = `r2://ecole-saas-tenant-assets/journal/${school.tenantId}/abc123.jpg`;
    const res = await write({ studentId: aziz.id, photoUrl }).expect(201);
    expect(res.body.photoUrl).toBe(photoUrl);
  });

  it('tells the parents of a child once a day, and nobody else', async () => {
    // A child of its own: the notices of the tests above may still be on their way.
    const sami = await school.createPupil(nursery, { firstName: 'Sami', lastName: 'Chebbi' });
    const father = await harness.createAccount(school.tenantId, UserRole.PARENT);
    await school.linkParent(father.id, sami.id);
    const stranger = await harness.createAccount(school.tenantId, UserRole.PARENT);
    const told = day;

    await write({ studentId: sami.id, meals: 'Tout mangé' });
    await school.noticesReach(father.id, 1);
    await write({ studentId: sami.id, nap: '1 h' });
    await fillGroup([{ studentId: sami.id, generalNote: 'Belle journée' }]);
    day = '2026-11-01';
    await write({ studentId: sami.id, meals: ' ' });
    // Notices leave in order: once the one of the next day is there, those above are settled.
    day = '2026-11-02';
    await write({ studentId: sami.id, meals: 'Tout mangé' });

    const notices = await school.noticesReach(father.id, 2);
    expect(notices.map(({ data }) => data)).toEqual([
      expect.objectContaining({ kind: 'journal', studentId: sami.id, date: told }),
      expect.objectContaining({ kind: 'journal', studentId: sami.id, date: '2026-11-02' }),
    ]);
    expect(await school.noticesOf(stranger.id)).toEqual([]);
  });
});
