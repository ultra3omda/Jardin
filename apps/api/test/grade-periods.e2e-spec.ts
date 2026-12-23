/**
 * Terms of the school year: what they hold back, and the trace they leave.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { type Caller, Gradebook, isoDay, THIS_YEAR } from './support/gradebook';

describe('A term (e2e)', () => {
  let harness: AccountsHarness;
  let book: Gradebook;
  let director: Caller;

  beforeAll(async () => {
    harness = await AccountsHarness.start('grade-periods');
  });

  beforeEach(async () => {
    book = await Gradebook.open(harness);
    director = await book.as(book.director);
    return () => book.clear();
  });

  afterAll(() => harness?.stop());

  const create = (startDate: string, endDate: string, name = 'Rattrapage') =>
    director('post', 'grade-periods', { name, startDate, endDate });

  it('belongs to the school year of its first day, which starts in August', async () => {
    const july = await create('2027-07-05', '2027-07-20');
    const august = await create('2027-08-30', '2027-11-20');

    expect(july.body).toMatchObject({ schoolYear: '2026-2027' });
    expect(august.body).toMatchObject({ schoolYear: '2027-2028' });
  });

  it('keeps a trace of who closed it, and of every reopening', async () => {
    const klass = await book.addClass('CP-A');
    const pupil = await book.addPupil(klass);
    await book.grade(await book.addTest(klass, await book.addSubject('Lecture')), pupil, 12);
    await director('post', 'bulletins/generate-class', {
      classId: klass.id,
      gradePeriodId: book.term1.id,
    });
    const colleague = await harness.createAccount(book.tenantId, 'SCHOOL_ADMIN');
    const path = `grade-periods/${book.term1.id}`;

    await director('post', `${path}/close`);
    await director('post', `${path}/close`);
    const reopened = await (await book.as(colleague))('patch', path, { isClosed: false });
    await director('patch', path, { isClosed: true });

    expect(reopened.body).toMatchObject({ isClosed: false });
    const term = {
      gradePeriodId: book.term1.id,
      name: 'Trimestre 1',
      schoolYear: THIS_YEAR,
      bulletinsAlreadyIssued: 1,
    };
    expect(await book.trail('period')).toEqual([
      { action: 'period.closed', userId: book.director.id, metadata: term },
      { action: 'period.reopened', userId: colleague.id, metadata: term },
      { action: 'period.closed', userId: book.director.id, metadata: term },
    ]);
  });

  it('does not take the text "false" for a yes: it would close what it is meant to reopen', async () => {
    const path = `grade-periods/${book.term1.id}`;

    const res = await director('patch', path, { isClosed: 'false' });

    expect(res.status).toBe(400);
    expect(await book.trail('period')).toEqual([]);
  });

  it('records new dates or a new name with the old ones, and nothing when nothing changed', async () => {
    const path = `grade-periods/${book.term1.id}`;
    const unchanged = {
      name: 'Trimestre 1',
      startDate: isoDay(book.term1.startDate),
      endDate: isoDay(book.term1.endDate),
    };

    await director('patch', path, unchanged);
    const res = await director('patch', path, { ...unchanged, name: 'T1' });

    expect(res.body).toMatchObject({ name: 'T1', isClosed: false });
    expect(await book.trail('period')).toMatchObject([
      {
        action: 'period.updated',
        metadata: {
          gradePeriodId: book.term1.id,
          fields: ['name'],
          values: { name: { from: 'Trimestre 1', to: 'T1' } },
        },
      },
    ]);
  });

  it('cannot take the name of another term of the same year', async () => {
    const res = await director('patch', `grade-periods/${book.term1.id}`, {
      name: 'Trimestre 2',
    });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      code: 'PERIOD_ALREADY_EXISTS',
      message: expect.stringMatching(/\.$/),
    });
  });

  it('is deleted only while nothing was graded in it, and that is recorded', async () => {
    const klass = await book.addClass('CP-A');
    await book.addTest(klass, await book.addSubject('Lecture'));

    const used = await director('delete', `grade-periods/${book.term1.id}`);
    const unused = await director('delete', `grade-periods/${book.term3.id}`);

    expect(used.status).toBe(400);
    expect(used.body).toMatchObject({
      code: 'PERIOD_IN_USE',
      message: expect.stringMatching(/\.$/),
    });
    expect(unused.status).toBe(204);
    expect(await book.trail('period')).toMatchObject([
      {
        action: 'period.deleted',
        metadata: { gradePeriodId: book.term3.id, name: 'Trimestre 3', schoolYear: THIS_YEAR },
      },
    ]);
  });

  it('is out of reach from another school', async () => {
    const elsewhere = await Gradebook.open(harness);
    const stranger = await elsewhere.as(elsewhere.director);
    const path = `grade-periods/${book.term1.id}`;

    const answers = [
      await stranger('patch', path, { isClosed: true }),
      await stranger('post', `${path}/close`),
      await stranger('delete', path),
    ];

    expect(answers.map(({ status }) => status)).toEqual([404, 404, 404]);
    expect(await book.trail('period')).toEqual([]);
  });
});
