/**
 * Subjects of the school: their grades outlive them.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import type { Class, Subject } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { type Caller, Gradebook } from './support/gradebook';

describe('A subject (e2e)', () => {
  let harness: AccountsHarness;
  let book: Gradebook;
  let director: Caller;
  let klass: Class;
  let science: Subject;

  beforeAll(async () => {
    harness = await AccountsHarness.start('subjects');
  });

  beforeEach(async () => {
    book = await Gradebook.open(harness);
    director = await book.as(book.director);
    klass = await book.addClass('CP-A');
    science = await book.addSubject('Éveil scientifique', 2);
    return () => book.clear();
  });

  afterAll(() => harness?.stop());

  const names = async (query = '') =>
    (await director('get', `subjects${query}`)).body.items.map((s: Subject) => s.name);

  it('cannot be deleted once tests or homework use it, and says how many', async () => {
    await book.addTest(klass, science);
    await book.addTest(klass, science);
    await harness.prisma.homework.create({
      data: {
        id: createId(),
        tenantId: book.tenantId,
        classId: klass.id,
        subjectId: science.id,
        title: 'Herbier',
        instructions: 'Cinq feuilles',
        dueDate: new Date(),
        createdById: book.director.id,
      },
    });

    const res = await director('delete', `subjects/${science.id}`);

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'SUBJECT_IN_USE', evaluations: 2, homeworks: 1 });
    expect(res.body.message).toMatch(/2 évaluations et 1 devoir.*archiv/);
    expect(await names()).toEqual(['Éveil scientifique']);
  });

  it('is archived instead: no longer offered, still named next to its grades, and can come back', async () => {
    const test = await book.addTest(klass, science);
    const path = `subjects/${science.id}`;

    const archived = await director('patch', path, { archived: true });

    expect(archived.status).toBe(200);
    expect(archived.body.archivedAt).toEqual(expect.any(String));
    expect(await names()).toEqual([]);
    expect(await names('?includeArchived=true')).toEqual(['Éveil scientifique']);
    const { body } = await director('get', `evaluations/${test.id}`);
    expect(body.evaluation).toMatchObject({ subjectName: 'Éveil scientifique' });

    expect((await director('patch', path, { archived: false })).body.archivedAt).toBeNull();
    expect(await names()).toEqual(['Éveil scientifique']);
    expect((await book.trail('subject')).map(({ action }) => action)).toEqual([
      'subject.archived',
      'subject.restored',
    ]);
  });

  it('is not archived by the text "false"', async () => {
    const res = await director('patch', `subjects/${science.id}`, { archived: 'false' });

    expect(res.status).toBe(400);
    expect(await names()).toEqual(['Éveil scientifique']);
  });

  it('is taken off its teachers when archived, whose subjects can then be changed again', async () => {
    const teacher = await book.addTeacher();
    const maths = await book.addSubject('Mathématiques');
    const reading = await book.addSubject('Lecture');
    const path = `users/teachers/${teacher.id}/subjects`;
    await director('patch', path, { subjectIds: [science.id, maths.id] });
    await book.addTest(klass, science);

    await director('patch', `subjects/${science.id}`, { archived: true });

    const kept = (await director('get', path)).body.items.map(
      ({ subjectId }: { subjectId: string }) => subjectId,
    );
    expect(kept).toEqual([maths.id]);
    expect((await director('patch', path, { subjectIds: [...kept, reading.id] })).status).toBe(200);
  });

  it('is deleted for good while nothing uses it, and its name is free again', async () => {
    expect((await director('delete', `subjects/${science.id}`)).status).toBe(204);

    expect(await names('?includeArchived=true')).toEqual([]);
    const again = await director('post', 'subjects', { name: science.name });
    expect(again.status).toBe(201);
    expect(await book.trail('subject')).toMatchObject([
      {
        action: 'subject.deleted',
        metadata: { subjectId: science.id, name: 'Éveil scientifique' },
      },
    ]);
  });

  it('comes back with its new settings when it is created again under an archived name', async () => {
    await book.addTest(klass, science);
    await director('patch', `subjects/${science.id}`, { archived: true });

    const res = await director('post', 'subjects', {
      name: 'Éveil scientifique',
      coefficient: 3,
      levels: ['CP'],
    });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id: science.id,
      coefficient: 3,
      levels: ['CP'],
      archivedAt: null,
    });
  });

  it('cannot take the name of another one', async () => {
    await book.addSubject('Lecture');

    const created = await director('post', 'subjects', { name: 'Lecture' });
    const renamed = await director('patch', `subjects/${science.id}`, { name: 'Lecture' });

    for (const { status, body } of [created, renamed]) {
      expect(status).toBe(400);
      expect(body).toMatchObject({
        code: 'SUBJECT_ALREADY_EXISTS',
        message: expect.stringMatching(/\.$/),
      });
    }
  });

  it('leaves a trace when its coefficient changes, since every average follows', async () => {
    await director('patch', `subjects/${science.id}`, { coefficient: 4 });
    await director('patch', `subjects/${science.id}`, { coefficient: 4 });

    expect(await book.trail('subject')).toMatchObject([
      {
        action: 'subject.updated',
        userId: book.director.id,
        metadata: { subjectId: science.id, values: { coefficient: { from: 2, to: 4 } } },
      },
    ]);
  });

  it('is out of reach from another school', async () => {
    const elsewhere = await Gradebook.open(harness);
    const stranger = await elsewhere.as(elsewhere.director);

    const answers = [
      await stranger('patch', `subjects/${science.id}`, { archived: true }),
      await stranger('delete', `subjects/${science.id}`),
    ];

    expect(answers.map(({ status }) => status)).toEqual([404, 404]);
    expect(await names()).toEqual(['Éveil scientifique']);
  });
});
