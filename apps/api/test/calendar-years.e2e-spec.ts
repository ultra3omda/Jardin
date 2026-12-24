/** Which events the calendar shows for a school year, and to whom they belong. */
import { currentSchoolYear, schoolYearFrom } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const CALENDAR = '/api/calendar';

const BACK_TO_SCHOOL = {
  title: 'Rentrée des classes',
  type: 'EVENT',
  startDate: '2027-09-15',
  endDate: '2027-09-15',
};

describe('The calendar of a school, year by year', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;
  let parent: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('calendar-years');
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    [director, parent] = await Promise.all([
      harness.account(school, UserRole.SCHOOL_ADMIN),
      harness.account(school, UserRole.PARENT),
    ]);
  });

  afterAll(() => harness.stop());

  const eventsOf = async (year?: string, reader = parent): Promise<{ id: string }[]> =>
    (
      await harness
        .as(reader)
        .get(year ? `${CALENDAR}?schoolYear=${year}` : CALENDAR)
        .expect(200)
    ).body;

  const idsOf = async (year?: string, reader = parent): Promise<string[]> =>
    (await eventsOf(year, reader)).map(({ id }) => id);

  const add = async (event: object = {}) =>
    (
      await harness
        .as(director)
        .post(CALENDAR)
        .send({ ...BACK_TO_SCHOOL, ...event })
        .expect(201)
    ).body;

  /** As the old form left it: under the year that was on the screen, or one typed by hand. */
  const filedUnder = async (schoolYear: string): Promise<string> => {
    const day = new Date('2027-10-04');
    const { id } = await harness.prisma.schoolCalendarEvent.create({
      data: {
        id: createId(),
        tenantId: school.id,
        title: 'Photo de classe',
        type: 'EVENT',
        startDate: day,
        endDate: day,
        schoolYear,
      },
    });
    return id;
  };

  it('puts an event in the year of its date, whatever year the page was on', async () => {
    const { id, schoolYear } = await add({ schoolYear: '2026-2027' });

    expect(schoolYear).toBe('2027-2028');
    expect(await idsOf('2027-2028')).toContain(id);
    expect(await idsOf('2026-2027')).not.toContain(id);
  });

  it('finds again the events that were filed under another year', async () => {
    const lost = await Promise.all([filedUnder('2026-2027'), filedUnder('2027/2028')]);

    expect(await idsOf('2027-2028')).toEqual(expect.arrayContaining(lost));
    expect(await idsOf('2026-2027')).not.toEqual(expect.arrayContaining([lost[0]]));
  });

  it('shows holidays that go from one year to the next in both', async () => {
    const { id } = await add({
      title: "Vacances d'été",
      type: 'VACATION',
      startDate: '2027-07-31',
      endDate: '2027-08-01',
    });

    expect(await idsOf('2026-2027')).toContain(id);
    expect(await idsOf('2027-2028')).toContain(id);
  });

  it('gives the year in progress to whoever asks for none', async () => {
    const now = currentSchoolYear('Africa/Tunis');
    const autumnOf = (year: string) => `${year.slice(0, 4)}-10-15`;
    const [last, current, next] = await Promise.all(
      [-1, 0, 1].map((offset) => {
        const day = autumnOf(schoolYearFrom(now, offset));
        return add({ startDate: day, endDate: day });
      }),
    );

    const shown = await idsOf();
    expect(shown).toContain(current.id);
    expect(shown).not.toContain(last.id);
    expect(shown).not.toContain(next.id);
  });

  it.each([
    ['a year that is none', { get: '?schoolYear=2027/2028' }],
    ['a day that does not exist', { send: { startDate: '2027-02-30', endDate: '2027-03-01' } }],
    ['a day written in another way', { send: { startDate: '15/09/2027' } }],
    ['an event without a name', { send: { title: '  ' } }],
  ])('refuses %s', async (_, { get, send }: { get?: string; send?: object }) => {
    const as = harness.as(director);
    const request = get
      ? as.get(`${CALENDAR}${get}`)
      : as.post(CALENDAR).send({ ...BACK_TO_SCHOOL, ...send });
    await request.expect(400);
  });

  it('says why an event cannot end before it starts', async () => {
    const { body } = await harness
      .as(director)
      .post(CALENDAR)
      .send({ ...BACK_TO_SCHOOL, endDate: '2027-09-14' })
      .expect(400);

    expect(body).toMatchObject({
      code: 'END_BEFORE_START',
      message: 'La date de fin ne peut pas être avant la date de début.',
    });
  });

  it('removes an event for everybody, but never one of another school', async () => {
    const { id } = await add({ title: 'Sortie annulée' });
    const elsewhere = await harness.account(await harness.openSchool(), UserRole.SCHOOL_ADMIN);

    const { body } = await harness.as(elsewhere).delete(`${CALENDAR}/${id}`).expect(404);
    expect(body.code).toBe('EVENT_NOT_FOUND');
    expect(await idsOf('2027-2028')).toContain(id);
    expect(await idsOf('2027-2028', elsewhere)).toEqual([]);

    await harness.as(director).delete(`${CALENDAR}/${id}`).expect(200);
    expect(await idsOf('2027-2028')).not.toContain(id);
  });
});
