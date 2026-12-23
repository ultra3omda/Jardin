import { describe, expect, it } from 'vitest';

import type { RowOf } from '../../prisma/demo/school-rows';
import { demoSchoolOn, SOME_DAYS } from '../../test/support/demo-rows';
import { DEMO_SCHOOL_SLUGS } from './demo-login.tenants';

type Lesson = RowOf<'TimeSlot'>;

const MONDAY_TO_SATURDAY = [1, 2, 3, 4, 5, 6];

/** Years a child of the level reaches in the first year of the school year. */
const AGES: Record<string, number> = { PS: 3, MS: 4, GS: 5, CP: 6, CE1: 7, CE2: 8 };

/** Two lessons at the same hour for the same class, the same teacher or in the same room. */
function clashes(lessons: Lesson[], what: (lesson: Lesson) => string | null | undefined): string[] {
  return lessons.flatMap((one, i) =>
    lessons
      .slice(i + 1)
      .filter(
        (other) =>
          what(one) &&
          what(one) === what(other) &&
          one.dayOfWeek === other.dayOfWeek &&
          one.periodStart < other.periodEnd &&
          other.periodStart < one.periodEnd,
      )
      .map((other) => `${what(one)}, day ${one.dayOfWeek}: ${one.id} and ${other.id}`),
  );
}

describe.each(DEMO_SCHOOL_SLUGS)('The classes of %s', (slug) => {
  const { of, school } = demoSchoolOn(slug, '2026-12-23');

  it('have lessons from Monday to Saturday, never two at the same hour', () => {
    const lessons = of('TimeSlot');

    for (const { id, name } of school.classes) {
      const days = lessons.filter(({ classId }) => classId === id).map((l) => l.dayOfWeek);
      expect([...new Set(days)].sort(), name).toEqual(MONDAY_TO_SATURDAY);
    }
    expect(clashes(lessons, (lesson) => lesson.classId)).toEqual([]);
    expect(clashes(lessons, (lesson) => lesson.teacherUserId)).toEqual([]);
    expect(clashes(lessons, (lesson) => lesson.room?.toLowerCase())).toEqual([]);
  });

  it('each have a room of their own and one teacher in charge, who teaches there', () => {
    expect(new Set(school.classes.map(({ room }) => room)).size).toBe(school.classes.length);

    for (const { id, name, teacherId } of school.classes) {
      const inCharge = of('ClassTeacher').filter((row) => row.classId === id && row.isMainTeacher);
      expect(
        inCharge.map(({ teacherUserId }) => teacherUserId),
        name,
      ).toEqual([teacherId]);
      const lessons = of('TimeSlot').filter(({ classId }) => classId === id);
      expect(
        lessons.map(({ teacherUserId }) => teacherUserId),
        name,
      ).toContain(teacherId);
    }
  });

  it('hold children of the age of their level, whatever the year', () => {
    for (const day of SOME_DAYS) {
      const written = demoSchoolOn(slug, day);
      const firstYear = Number(written.school.clock.schoolYear.slice(0, 4));
      const levels = new Map(written.of('Class').map(({ id, level }) => [id, level]));

      for (const { firstName, lastName, dateOfBirth, classId } of written.of('Student')) {
        const age = firstYear - new Date(dateOfBirth).getUTCFullYear();
        const level = levels.get(classId ?? '') ?? '';
        expect(age, `${firstName} ${lastName}, ${level}, on ${day}`).toBe(AGES[level]);
      }
    }
  });

  it('hold children whom the school knows whom to call for', () => {
    for (const { id, firstName } of of('Student')) {
      const first = of('ParentStudent').filter((l) => l.studentId === id && l.isPrimaryContact);
      expect(first, firstName).toHaveLength(1);
    }
  });
});

describe('The demo parent', () => {
  it('follows her own two children in the primary school', () => {
    const { school } = demoSchoolOn('demo-ecole', '2026-12-23');

    expect(school.children.map(({ fullName, className }) => `${fullName}, ${className}`)).toEqual([
      'Lina Ben Ali, CP-A',
      'Karim Ben Ali, CE2-A',
    ]);
  });

  it('follows her own child in the kindergarten', () => {
    const { school } = demoSchoolOn('demo-maternelle', '2026-12-23');

    expect(school.children.map(({ fullName, className }) => `${fullName}, ${className}`)).toEqual([
      'Adam Zouari, Petite Section',
    ]);
  });
});

describe('The kindergarten', () => {
  it('has a day made of games, meals and rest, not of school subjects', () => {
    const { of } = demoSchoolOn('demo-maternelle', '2026-12-23');

    const day = of('TimeSlot').map(({ subject }) => subject);
    for (const moment of ['Accueil', 'Regroupement', 'Motricité', 'Repas', 'Sieste', 'Goûter']) {
      expect(day.join(' · ')).toContain(moment);
    }
    const lessons = ['Mathématiques', 'Français', 'Histoire', 'Évaluation'];
    expect(day.filter((subject) => lessons.some((lesson) => subject.includes(lesson)))).toEqual([]);
  });
});
