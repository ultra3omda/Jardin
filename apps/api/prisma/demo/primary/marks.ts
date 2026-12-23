/** The terms, the tests, the marks and the report cards of the primary school. */
import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { buildSnapshot } from '../../../src/bulletins/bulletin-snapshot';
import { addDays, instantAt, weekdayOf, type DemoTerm } from '../demo-clock';
import type { DemoPupil, DemoSchool } from '../demo-school';
import { draw } from '../draw';
import type { RowOf, SchoolRows } from '../school-rows';
import { testsOf, type PlannedTest } from './tests-plan';

const SCALE = 20;
const SUNDAY = 7;
const MARKED_AT = '17:30';
const CARDS_ISSUED_AT = '16:00';

export function markRows(school: DemoSchool): SchoolRows {
  const tests = testsOf(school);
  const marks = new Map(tests.map((test) => [test.id, marksOf(test)]));
  return {
    GradePeriod: school.clock.terms.map((term) => ({
      ...term,
      id: termId(school, term),
      schoolYear: school.clock.schoolYear,
      startDate: toDateColumn(term.startDate),
      endDate: toDateColumn(term.endDate),
    })),
    Evaluation: tests.map((test) => ({
      id: test.id,
      classId: test.group.id,
      subjectId: test.subject.id,
      gradePeriodId: termId(school, test.term),
      title: test.title,
      date: toDateColumn(test.date),
      maxScore: test.maxScore,
      createdById: test.subject.teacherId,
    })),
    Grade: tests.flatMap((test) =>
      [...(marks.get(test.id) ?? [])].map(([studentId, score]) => ({
        id: school.rowId('grade', test.id, studentId),
        evaluationId: test.id,
        studentId,
        score,
        createdAt: instantAt(test.date, MARKED_AT),
      })),
    ),
    Bulletin: school.pupils.map((pupil) => cardRow(school, pupil, tests, marks)),
  };
}

const termId = (school: DemoSchool, { name }: DemoTerm): string => school.rowId(name);

/** The marks of a test, by pupil. Half of the class waits for those of the latest one. */
function marksOf(test: PlannedTest): Map<string, number> {
  const { group, marks } = test;
  if (marks === 'none') return new Map();
  const marked = marks === 'all' ? group.pupils : group.pupils.filter((_, i) => i % 2 === 0);
  return new Map(marked.map((pupil) => [pupil.id, scoreOf(pupil, test)]));
}

/** Half points: around 14 out of 20 for the class, better or worse with the pupil and the subject. */
function scoreOf({ key }: DemoPupil, { id, subject, maxScore }: PlannedTest): number {
  const usual = draw(key, 21, 34) / 2;
  const inSubject = draw(`${key} ${subject.key}`, -3, 3) / 2;
  const thatDay = draw(`${key} ${id}`, -4, 4) / 2;
  const outOfTwenty = Math.min(Math.max(usual + inSubject + thatDay, 0), SCALE);
  return Math.round((outOfTwenty * maxScore * 2) / SCALE) / 2;
}

/** The card of the last term that is over; at the start of the year, of the one that runs. */
function cardRow(
  school: DemoSchool,
  { id, firstName, lastName, className, classId }: DemoPupil,
  tests: PlannedTest[],
  marks: Map<string, Map<string, number>>,
): RowOf<'Bulletin'> {
  const { clock } = school;
  const term = clock.terms.filter(({ isClosed }) => isClosed).at(-1);
  const issuedOn = term ? lastSchoolDay(term.endDate) : clock.pastDays[0];
  const about = term ?? clock.term;
  const evaluations = tests
    .filter((test) => test.group.id === classId && test.term === about && test.date < issuedOn)
    .map((test) => {
      const score = marks.get(test.id)?.get(id);
      return {
        ...test,
        date: toDateColumn(test.date),
        grades: score === undefined ? [] : [{ score }],
      };
    });
  const generatedAt = instantAt(issuedOn, CARDS_ISSUED_AT);
  const card = buildSnapshot({
    student: { id, firstName, lastName, classroom: className },
    period: { id: termId(school, about), name: about.name, schoolYear: clock.schoolYear },
    schoolName: school.name,
    evaluations,
  });
  return {
    id: school.rowId('card', id),
    studentId: id,
    gradePeriodId: termId(school, about),
    data: { ...card, generatedAt: generatedAt.toISOString() },
    generatedById: school.accountId('admin'),
    generatedAt,
  };
}

const lastSchoolDay = (day: string): string => (weekdayOf(day) === SUNDAY ? addDays(day, -1) : day);
