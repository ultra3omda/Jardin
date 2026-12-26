import { ofName, schoolYearOf } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import { addDays, instantAt, isSchoolDay, weekdayOf } from '../../prisma/demo/demo-clock';
import { isPublicHoliday } from '../../prisma/demo/holidays';
import { demoSchoolOn, SOME_DAYS } from '../../test/support/demo-rows';
import { DEMO_SCHOOL_SLUGS, type DemoSchoolSlug } from './demo-login.tenants';

const PERSONAS: Record<DemoSchoolSlug, Record<string, string>> = {
  'demo-ecole': { admin: 'ALL', prof: 'TEACHERS', staff: 'STAFF', parent: 'PARENTS' },
  'demo-maternelle': { admin: 'ALL', anim: 'TEACHERS', staff: 'STAFF', parent: 'PARENTS' },
};

const at = (date: Date | string | null | undefined): number => new Date(date ?? 0).getTime();
const dayOf = (date: Date | string): string => new Date(date).toISOString().slice(0, 10);

/** Everything a trace is about: the names of its ids end with `Id` or `Ids`. */
function idsIn(value: unknown, name = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((item) => idsIn(item, name));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, held]) => idsIn(held, key));
  }
  return /Ids?$/.test(name) ? [String(value)] : [];
}

describe.each(DEMO_SCHOOL_SLUGS)('What is said at %s', (slug) => {
  const { of, school } = demoSchoolOn(slug, '2026-12-23');
  const personas = Object.entries(PERSONAS[slug]);
  const teacher = slug === 'demo-ecole' ? 'prof' : 'anim';
  const talksOf = (userId: string) =>
    of('ConversationParticipant').filter((participant) => participant.userId === userId);

  it('has conversations of a few messages for each account of the demo', () => {
    for (const [key] of personas) {
      expect(talksOf(school.accountId(key)).length, key).toBeGreaterThan(0);
    }
    expect(talksOf(school.accountId('parent')).length).toBeGreaterThan(1);
    expect(of('Conversation').length).toBeGreaterThanOrEqual(3);

    for (const { id, updatedAt } of of('Conversation')) {
      const people = of('ConversationParticipant').filter(
        ({ conversationId }) => conversationId === id,
      );
      const messages = of('Message').filter(({ conversationId }) => conversationId === id);
      expect(people).toHaveLength(2);
      expect(messages.length).toBeGreaterThanOrEqual(4);
      expect(messages.length).toBeLessThanOrEqual(6);
      expect(new Set(messages.map(({ senderId }) => senderId))).toEqual(
        new Set(people.map(({ userId }) => userId)),
      );
      expect(at(updatedAt)).toBe(Math.max(...messages.map(({ createdAt }) => at(createdAt))));
    }
  });

  it('is read in the order it was written, up to the last word that waits for its reader', () => {
    for (const { id } of of('Conversation')) {
      const messages = of('Message').filter(({ conversationId }) => conversationId === id);
      for (const [i, { createdAt, readAt }] of messages.entries()) {
        const next = messages[i + 1];
        if (!next) {
          expect(readAt ?? null).toBeNull();
          continue;
        }
        expect(at(readAt)).toBeGreaterThan(at(createdAt));
        expect(at(readAt)).toBeLessThan(at(next.createdAt));
      }
    }
  });

  it('is announced to everybody in the last days, once in Arabic too', () => {
    for (const day of SOME_DAYS) {
      const written = demoSchoolOn(slug, day);
      const { now, pastDays } = written.school.clock;
      const recent = written
        .of('Announcement')
        .filter(({ publishAt }) => at(publishAt) > at(instantAt(pastDays[9], '00:00')));

      for (const [key, audience] of personas) {
        const readable = recent.filter(
          (row) => key === 'admin' || ['ALL', audience].includes(row.audience ?? 'ALL'),
        );
        expect(readable.length, `${key} on ${day}`).toBeGreaterThan(1);
      }
      expect(recent.every(({ publishAt }) => at(publishAt) < at(now))).toBe(true);
      expect(recent.some(({ body }) => /[\u0600-\u06FF]/.test(body))).toBe(true);
    }
  });

  it('tells each account of the demo six things at least, some of them not read yet', () => {
    const team = new Set(['MESSAGE', 'ANNOUNCEMENT', 'APPOINTMENT']);
    for (const [key] of personas) {
      const mine = of('Notification').filter(({ userId }) => userId === school.accountId(key));
      expect(mine.length, key).toBeGreaterThanOrEqual(6);
      expect(
        mine.some(({ readAt }) => !readAt),
        key,
      ).toBe(true);
      expect(
        mine.some(({ readAt }) => readAt),
        key,
      ).toBe(true);
      if (key !== 'parent')
        expect(
          mine.every(({ type }) => team.has(type)),
          key,
        ).toBe(true);
    }
  });

  it('tells the demo parent of every subject of the school', () => {
    const parentId = school.accountId('parent');
    const told = of('Notification').filter(({ userId }) => userId === parentId);
    const usual = [
      'MESSAGE',
      'ANNOUNCEMENT',
      'APPOINTMENT',
      'ATTENDANCE',
      'INVOICE',
      'PAYMENT_REMINDER',
      'OBSERVATION',
      'ACTIVITY_REPORT',
      'SYSTEM',
    ];
    const expected = slug === 'demo-ecole' ? [...usual, 'GRADE'] : usual;
    expect([...new Set(told.map(({ type }) => type))].sort()).toEqual([...expected].sort());
  });

  it("says « d'Amine » of a pupil, never « de Amine »", () => {
    const texts = of('Notification').map(({ title, body }) => `${title} ${body}`);
    const pupils = school.pupils.map(({ fullName }) => fullName);
    const wrong = pupils
      .filter((name) => ofName(name).startsWith("d'"))
      .filter((name) => texts.some((text) => text.includes(`de ${name}`)));

    expect(wrong).toEqual([]);
  });

  it('leads each notification to something that exists', () => {
    const ids = new Set(
      (['Conversation', 'Announcement', 'Invoice', 'FeeInstallment', 'Student'] as const)
        .flatMap((table) => of(table).map(({ id }) => id))
        .concat(of('Activity').map(({ id }) => id))
        .concat(of('Appointment').map(({ id }) => id)),
    );
    for (const { title, data } of of('Notification')) {
      const links = Object.entries(data as Record<string, unknown>).filter(([name]) =>
        name.endsWith('Id'),
      );
      for (const [name, id] of links) expect(ids.has(String(id)), `${title} ${name}`).toBe(true);
    }
  });

  it('leaves the family time with the teacher and the director in the next days', () => {
    for (const day of SOME_DAYS) {
      const written = demoSchoolOn(slug, day);
      const { now } = written.school.clock;
      const ahead = written.of('AppointmentSlot').filter(({ startsAt }) => at(startsAt) > at(now));
      const booked = new Map(written.of('Appointment').map((row) => [row.slotId, row]));

      expect(ahead.filter(({ isBooked }) => !isBooked).length, day).toBeGreaterThanOrEqual(6);
      const requests = ahead.flatMap(({ id, isBooked }) => (isBooked ? [booked.get(id)] : []));
      const statuses = requests.map((request) => request?.status ?? 'REQUESTED');
      expect(statuses, day).toEqual(expect.arrayContaining(['REQUESTED', 'CONFIRMED']));
      const parentId = written.school.accountId('parent');
      expect(requests.some((request) => request?.parentUserId === parentId)).toBe(true);
      expect(new Set(ahead.map(({ staffUserId }) => staffUserId))).toContain(
        written.school.accountId(teacher),
      );
    }
    expect(of('AppointmentType').length).toBeGreaterThan(1);
  });

  it('books nobody during their lessons, nor twice at the same time', () => {
    for (const day of SOME_DAYS) {
      const written = demoSchoolOn(slug, day);
      const slots = written.of('AppointmentSlot');
      for (const { id, staffUserId, startsAt, endsAt } of slots) {
        expect(at(startsAt)).toBeLessThan(at(endsAt));
        const onDay = dayOf(startsAt);
        const taken = [
          ...slots
            .filter((other) => other.id !== id && other.staffUserId === staffUserId)
            .map((other) => ({ from: at(other.startsAt), to: at(other.endsAt) })),
          ...written
            .of('TimeSlot')
            .filter(
              (slot) => slot.teacherUserId === staffUserId && slot.dayOfWeek === weekdayOf(onDay),
            )
            .map((slot) => ({
              from: at(instantAt(onDay, slot.periodStart)),
              to: at(instantAt(onDay, slot.periodEnd)),
            })),
        ];
        const clashes = taken.filter(({ from, to }) => from < at(endsAt) && at(startsAt) < to);
        expect(clashes, `${id} on ${day}`).toEqual([]);
      }
    }
  });
});

describe.each(DEMO_SCHOOL_SLUGS)('The calendar of %s', (slug) => {
  it('holds six events of the school year at least, some of them to come', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn(slug, day);
      const events = of('SchoolCalendarEvent');
      const ofTheYear = events.filter(({ schoolYear }) => schoolYear === school.clock.schoolYear);

      expect(ofTheYear.length, day).toBeGreaterThanOrEqual(6);
      const toCome = events.filter(({ startDate }) => dayOf(startDate) > day);
      expect(toCome.length, day).toBeGreaterThan(0);
      for (const { title, startDate, endDate, schoolYear } of events) {
        expect(dayOf(startDate) <= dayOf(endDate), title).toBe(true);
        expect(schoolYear, `${title} on ${day}`).toBe(schoolYearOf(dayOf(startDate)));
      }
    }
  });

  it('closes the school on no day when somebody is there', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn(slug, day);
      const { pastDays, nextDays, mealDays } = school.clock;
      const lived = [...pastDays, day, ...nextDays, ...mealDays];

      const closed = of('SchoolCalendarEvent').filter(({ type }) =>
        ['VACATION', 'HOLIDAY'].includes(type),
      );
      const holidays = closed.filter(({ type }) => type === 'HOLIDAY');
      expect(holidays, day).toHaveLength(isPublicHoliday(day) ? 7 : 8);
      for (const { title, startDate, endDate } of closed) {
        const clash = lived.find((d) => dayOf(startDate) <= d && d <= dayOf(endDate));
        expect(clash, `${title} on ${day}`).toBeUndefined();
      }
    }
  });

  it('gathers nobody on a Sunday or on a public holiday', () => {
    for (const day of SOME_DAYS) {
      const { of } = demoSchoolOn(slug, day);
      const gatherings = [
        ...of('SchoolCalendarEvent')
          .filter(({ type }) => ['EVENT', 'MEETING'].includes(type))
          .map(({ title, startDate }) => ({ title, on: dayOf(startDate) })),
        ...of('AppointmentSlot')
          .filter(({ startsAt }) => dayOf(startsAt) > day)
          .map(({ id, startsAt }) => ({ title: id, on: dayOf(startsAt) })),
      ];
      expect(
        gatherings.filter(({ on }) => !isSchoolDay(on)),
        day,
      ).toEqual([]);
    }
  });

  it('plans examinations in the primary school only', () => {
    const planned = SOME_DAYS.flatMap((day) => demoSchoolOn(slug, day).of('SchoolCalendarEvent'));
    const exams = planned.filter(({ type }) => type === 'EXAM');
    expect(exams.length > 0).toBe(slug === 'demo-ecole');
    const days = exams.flatMap(({ startDate, endDate }) => [dayOf(startDate), dayOf(endDate)]);
    expect(days.filter((day) => !isSchoolDay(day))).toEqual([]);
  });
});

describe('The activity journal of the director', () => {
  it.each(DEMO_SCHOOL_SLUGS)('tells what the team of %s did in the last days', (slug) => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn(slug, day);
      const traces = of('AuditLog');
      const oldest = addDays(school.clock.today, -14);
      const ids = new Set(
        [...of('User'), ...of('Student'), ...of('Class'), ...of('Homework'), ...of('Evaluation')]
          .concat([...of('DailyLogEntry'), ...of('Activity'), ...of('DisciplineIncident')])
          .map(({ id }) => id)
          .concat(Object.keys(PERSONAS[slug]).map((key) => school.accountId(key))),
      );

      expect(traces.length).toBeGreaterThanOrEqual(5);
      expect(new Set(traces.map(({ userId }) => userId)).size).toBeGreaterThan(2);
      expect(
        traces.every(({ createdAt }) => dayOf(createdAt as Date) > oldest),
        day,
      ).toBe(true);
      for (const { action, metadata } of traces) {
        const unknown = idsIn(metadata).filter((id) => !ids.has(id));
        expect(unknown, `${action} on ${day}`).toEqual([]);
      }
    }
  });
});
