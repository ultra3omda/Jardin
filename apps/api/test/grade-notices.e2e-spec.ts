/** Parents hear of a mark, then that it was corrected: never of a second one that does not exist. */
import { createId } from '@paralleldrive/cuid2';
import type { Evaluation, Student, User } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { type Caller, Gradebook } from './support/gradebook';
import { phoneToken, watchPhones, type ShownPush } from './support/phone';

const NEW = 'Nouvelle note : Maths';
const CORRECTED = 'Note modifiée : Maths';
const NEW_IN_READING = 'Nouvelle note : Lecture';
const PAGE = { web: '/notes', mobile: '/(app)/pedagogy' };

const titlesOf = (told: { title: string }[]): string[] => told.map(({ title }) => title);

describe('What a family hears about a mark (e2e)', () => {
  let harness: AccountsHarness;
  let book: Gradebook;
  let shown: ShownPush[];
  let yasmine: Student;
  let test: Evaluation;
  let readingTest: Evaluation;
  let mother: User;
  let teacher: Caller;

  beforeAll(async () => {
    shown = watchPhones();
    harness = await AccountsHarness.start('grade-notices');
  });

  beforeEach(async () => {
    book = await Gradebook.open(harness);
    const klass = await book.addClass('CP-A');
    const [maths, reading] = [await book.addSubject('Maths'), await book.addSubject('Lecture')];
    yasmine = await book.addPupil(klass, { firstName: 'Yasmine' });
    test = await book.addTest(klass, maths);
    readingTest = await book.addTest(klass, reading);
    const { id } = await book.addParentOf(yasmine);
    mother = await harness.prisma.user.update({
      where: { id },
      data: { expoPushToken: phoneToken() },
    });
    const charges = [maths, reading].map(({ name }) => ({ klass, subject: name }));
    teacher = await book.as(await book.addTeacher(...charges));
    return () => book.clear();
  });

  afterAll(async () => {
    await harness.stop();
    vi.unstubAllGlobals();
  });

  async function mark(score: number, { id } = test): Promise<void> {
    const body = { studentId: yasmine.id, score };
    expect((await teacher('put', `evaluations/${id}/grades`, body)).status).toBe(200);
  }

  const listed = async (): Promise<{ title: string; body: string }[]> =>
    (await (await book.as(mother))('get', 'notifications').expect(200)).body.items;

  /** Her list, her mails and her phone, once each has at least this many. */
  async function heard(count: number) {
    const once = <T>(read: () => T[] | Promise<T[]>) =>
      harness.eventually(read, ({ length }) => length >= count);
    return {
      items: await once(listed),
      subjects: (await once(() => harness.mailsTo(mother.email))).map(({ subject }) => subject),
      pushes: await once(() => shown.filter(({ to }) => to === mother.expoPushToken)),
    };
  }

  it('hears that it was corrected, in the list, by mail and on the phone', async () => {
    await mark(12);
    await heard(1);

    await mark(17.25);

    const { items, subjects, pushes } = await heard(2);
    const corrected = {
      title: CORRECTED,
      body: 'La note de Yasmine Exemple en Maths a été modifiée (Trimestre 1).',
    };
    expect(items).toMatchObject([
      { ...corrected, type: 'GRADE', destination: PAGE },
      { title: NEW, destination: PAGE },
    ]);
    expect(subjects).toEqual([NEW, CORRECTED]);
    expect(pushes).toMatchObject([{ title: NEW }, corrected]);
    // These show on a locked phone: which mark it is stays inside Klasso.
    expect(JSON.stringify([items, subjects, pushes])).not.toMatch(/17[.,]25/);
  });

  it('hears nothing when it is saved again, nor when it is taken back', async () => {
    await mark(12);
    await heard(1);

    await mark(12);
    const removed = await teacher('delete', `evaluations/${test.id}/grades/${yasmine.id}`);
    expect(removed.status).toBe(204);
    // Nothing is left to correct: the next one is a new mark.
    await mark(14);
    // Leaves last: once it is there, whatever else was said is there too.
    await mark(9, readingTest);

    const { items, subjects, pushes } = await heard(3);
    for (const titles of [titlesOf(items), subjects, titlesOf(pushes)]) {
      expect([...titles].sort()).toEqual([NEW_IN_READING, NEW, NEW]);
    }
  });

  it('still reads what was kept before corrections had words of their own', async () => {
    const before = {
      type: 'GRADE',
      title: NEW,
      body: 'Une nouvelle note en Maths a été publiée pour Yasmine Exemple (Trimestre 1).',
    } as const;
    await harness.prisma.notification.create({
      data: {
        ...before,
        id: createId(),
        tenantId: book.tenantId,
        userId: mother.id,
        data: { studentName: 'Yasmine Exemple', subjectName: 'Maths', periodName: 'Trimestre 1' },
      },
    });

    expect(await listed()).toMatchObject([{ ...before, destination: PAGE }]);
  });
});
