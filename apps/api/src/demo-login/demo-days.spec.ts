import { USUAL_MEALS, USUAL_NAPS } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import { addDays } from '../../prisma/demo/demo-clock';
import { demoSchoolOn, SOME_DAYS } from '../../test/support/demo-rows';
import { DEMO_SCHOOL_SLUGS } from './demo-login.tenants';

const dayOf = (date: Date | string | null | undefined): string =>
  date ? new Date(date).toISOString().slice(0, 10) : '';

const JOURNAL_DAYS = 6;
const CAME = new Set(['PRESENT', 'LATE']);

describe.each(DEMO_SCHOOL_SLUGS)('The register of %s', (slug) => {
  it('is called today and was on the last ten school days, for every pupil', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn(slug, day);
      const lines = new Map<string, string[]>();
      for (const { studentId, classId, date } of of('Attendance')) {
        const pupil = school.pupils.find(({ id }) => id === studentId);
        expect(classId).toBe(pupil?.classId);
        lines.set(studentId, [...(lines.get(studentId) ?? []), dayOf(date)]);
      }

      const expected = [school.clock.today, ...school.clock.pastDays].sort();
      for (const { id } of school.pupils) expect(lines.get(id)?.sort(), day).toEqual(expected);
    }
  });

  it('shows a school where most children come, and a few do not', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn(slug, day);
      const today = of('Attendance').filter(({ date }) => dayOf(date) === school.clock.today);

      const here = today.filter(({ status }) => status === 'PRESENT').length / today.length;
      expect(here, day).toBeGreaterThan(0.7);
      expect(here, day).toBeLessThan(1);
    }
  });

  it('has an absence and a late arrival for the demo parent to read', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn(slug, day);
      const mine = new Set(school.children.map(({ id }) => id));

      const read = of('Attendance').filter(({ studentId }) => mine.has(studentId));
      const statuses = new Set(read.map(({ status }) => status));
      expect(statuses.has('LATE'), day).toBe(true);
      expect(statuses.has('EXCUSED') || statuses.has('ABSENT'), day).toBe(true);
    }
  });
});

describe('The homework of the demo primary school', () => {
  it('is due this week in every class, on a day the class has that lesson', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn('demo-ecole', day);
      const { today } = school.clock;
      const names = new Map(of('Subject').map(({ id, name }) => [id, name]));

      for (const { id, name } of school.classes) {
        const ofClass = of('Homework').filter(({ classId }) => classId === id);
        const thisWeek = ofClass.filter(
          ({ dueDate }) => dayOf(dueDate) > today && dayOf(dueDate) <= addDays(today, 7),
        );
        expect(thisWeek.length, `${name} on ${day}`).toBeGreaterThanOrEqual(2);
        for (const { dueDate, subjectId, title } of ofClass) {
          const taught = of('TimeSlot').some(
            ({ classId, dayOfWeek, subject }) =>
              classId === id &&
              subject === names.get(subjectId ?? '') &&
              dayOfWeek === new Date(dueDate).getUTCDay(),
          );
          expect(taught, `${title}, ${name}, for ${dayOf(dueDate)}`).toBe(true);
        }
      }
    }
  });

  it('that is over says who handed it in, for the whole class', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn('demo-ecole', day);

      const over = of('Homework').filter(({ dueDate }) => dayOf(dueDate) < school.clock.today);
      expect(over.length, day).toBeGreaterThanOrEqual(school.classes.length);
      for (const { id, classId } of over) {
        const answers = of('HomeworkSubmission').filter(({ homeworkId }) => homeworkId === id);
        const pupils = school.pupils.filter((pupil) => pupil.classId === classId);
        expect(answers.map(({ studentId }) => studentId).sort()).toEqual(
          pupils.map((pupil) => pupil.id).sort(),
        );
        for (const { status, submittedAt } of answers) {
          expect(submittedAt != null, `${id} ${status}`).toBe(status !== 'PENDING');
        }
      }
    }
  });
});

describe('The behaviour of the pupils of the demo primary school', () => {
  it('has an incident for the demo parent, settled with a word on how', () => {
    const { of, school } = demoSchoolOn('demo-ecole', '2026-12-23');
    const mine = new Set(school.children.map(({ id }) => id));

    const incidents = of('DisciplineIncident');
    expect(incidents.filter(({ studentId }) => mine.has(studentId))).toMatchObject([
      { status: 'RESOLVED' },
    ]);
    for (const { status, resolvedAt, resolvedById, resolutionNote } of incidents) {
      const settled = [resolvedAt, resolvedById, resolutionNote].map((fact) => fact != null);
      expect(settled).toEqual(Array(3).fill(status === 'RESOLVED'));
    }
  });
});

describe('The journal of the demo kindergarten', () => {
  it('is filled in today and on the five school days before, for every child who came', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn('demo-maternelle', day);
      const { today, pastDays } = school.clock;
      const days = [today, ...pastDays.slice(0, JOURNAL_DAYS - 1)].sort();

      for (const { id, firstName } of school.pupils) {
        const came = of('Attendance')
          .filter(({ studentId, status }) => studentId === id && CAME.has(String(status)))
          .map(({ date }) => dayOf(date));
        const entries = of('DailyLogEntry').filter(({ studentId }) => studentId === id);
        expect(entries.map(({ date }) => dayOf(date)).sort(), `${firstName}, ${day}`).toEqual(
          days.filter((d) => came.includes(d)),
        );
        for (const { meals, nap, mood, bathroom, activitiesNote } of entries) {
          expect(USUAL_MEALS, firstName).toContain(meals);
          expect(USUAL_NAPS, firstName).toContain(nap);
          expect([mood, bathroom, activitiesNote].every(Boolean), firstName).toBe(true);
        }
      }
    }
  });

  it('does not say the same of everybody', () => {
    const { of } = demoSchoolOn('demo-maternelle', '2026-12-23');
    const said = (what: 'meals' | 'nap' | 'mood' | 'activitiesNote'): number =>
      new Set(of('DailyLogEntry').map((entry) => entry[what])).size;

    expect(said('meals')).toBeGreaterThanOrEqual(3);
    expect(said('nap')).toBeGreaterThanOrEqual(3);
    expect(said('mood')).toBeGreaterThanOrEqual(3);
    expect(said('activitiesNote')).toBeGreaterThanOrEqual(JOURNAL_DAYS);
  });
});

describe.each([
  ['demo-ecole', 5, 3],
  ['demo-maternelle', 6, 6],
] as const)('The observations and activities of %s', (slug, observations, areas) => {
  it('let the demo parent follow what her children learn, area by area', () => {
    const { of, school } = demoSchoolOn(slug, '2026-12-23');
    const mine = new Set(school.children.map(({ id }) => id));

    const shared = of('Observation').filter(
      ({ studentId, visibleToParent }) => mine.has(studentId) && visibleToParent !== false,
    );
    expect(shared.length).toBeGreaterThanOrEqual(observations);
    expect(new Set(shared.map(({ category }) => category)).size).toBeGreaterThanOrEqual(areas);
    expect(of('Observation').some(({ visibleToParent }) => visibleToParent === false)).toBe(true);
  });

  it('have an activity today and others this week, each with its group', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn(slug, day);
      const { today } = school.clock;

      const days = of('Activity').map(({ scheduledAt, classId }) => {
        expect(classId).toBeTruthy();
        return dayOf(scheduledAt);
      });
      expect(days, day).toContain(today);
      expect(days.filter((d) => d > today && d <= addDays(today, 7)).length, day).toBeGreaterThan(
        0,
      );
      expect(days.filter((d) => d < today && d >= addDays(today, -7)).length, day).toBeGreaterThan(
        0,
      );
    }
  });

  it('are never about a child who was away that day', () => {
    const { of } = demoSchoolOn(slug, '2026-12-23');
    const away = new Set(
      of('Attendance')
        .filter(({ status }) => !CAME.has(String(status)))
        .map(({ studentId, date }) => `${studentId} ${dayOf(date)}`),
    );
    const heldOn = new Map(of('Activity').map(({ id, scheduledAt }) => [id, dayOf(scheduledAt)]));

    const told = [
      ...of('Observation').map((row) => `${row.studentId} ${dayOf(row.observedAt)}`),
      ...of('DisciplineIncident').map((row) => `${row.studentId} ${dayOf(row.occurredAt)}`),
      ...of('ActivityParticipation')
        .filter(({ activityId }) => (heldOn.get(activityId) ?? '') < '2026-12-23')
        .map((row) => `${row.studentId} ${heldOn.get(row.activityId)}`),
    ];
    expect(away.size).toBeGreaterThan(0);
    expect(told.filter((line) => away.has(line))).toEqual([]);
  });

  it('tell the demo parent how an activity of her child went', () => {
    const { of, school } = demoSchoolOn(slug, '2026-12-23');
    const mine = new Set(school.children.map(({ id }) => id));

    const told = of('ActivityReport').filter(
      ({ activityId, visibleToParent }) =>
        visibleToParent !== false &&
        of('ActivityParticipation').some(
          (took) => took.activityId === activityId && mine.has(took.studentId),
        ),
    );
    expect(told).toHaveLength(1);
  });
});
