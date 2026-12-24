import { z } from 'zod';

import { computeAverages, scoreOutOf20 } from '../evaluations/averages';

const gradeSchema = z.object({
  evalTitle: z.string(),
  date: z.string(),
  score: z.number(),
  maxScore: z.number(),
  scaledScore: z.number(),
});

const subjectSchema = z.object({
  subjectId: z.string(),
  subjectName: z.string(),
  /** Absent from the cards issued before coefficients were applied: they were not weighted. */
  coefficient: z.number().optional(),
  grades: z.array(gradeSchema),
  average: z.number().nullable(),
});

/** What a report card says. Stored when it is issued, and printed from there ever after. */
const snapshotSchema = z.object({
  student: z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    /** The class of the pupil in that term. */
    classroom: z.string(),
  }),
  period: z.object({ id: z.string(), name: z.string(), schoolYear: z.string() }),
  schoolName: z.string(),
  subjects: z.array(subjectSchema),
  overallAverage: z.number().nullable(),
  generatedAt: z.string(),
});

export type BulletinSnapshot = z.infer<typeof snapshotSchema>;
type SubjectGrades = Omit<z.infer<typeof subjectSchema>, 'average'> & { coefficient: number };

/** A stored card, or null when its content is not one: rows were once written without any check. */
export function readSnapshot(data: unknown): BulletinSnapshot | null {
  const parsed = snapshotSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

/** What the file of a card is called: families keep several, of several children. */
export const cardFileName = ({ student, period }: BulletinSnapshot): string =>
  `bulletin ${student.firstName} ${student.lastName} ${period.name} ${period.schoolYear}`;

/** Whether both cards read the same, apart from their date. */
export function saysTheSame(stored: unknown, draft: BulletinSnapshot): boolean {
  const content = (data: unknown) => {
    const card = readSnapshot(data);
    // Parsing also puts the keys in one order: PostgreSQL stores them in its own.
    return card && JSON.stringify({ ...card, generatedAt: null });
  };
  return content(stored) === content(draft);
}

/**
 * Whether the results of an issued card are still those of the gradebook. Only
 * grades and averages count: renaming the school does not put its past cards
 * out of date.
 */
export function hasSameResults(stored: unknown, draft: BulletinSnapshot): boolean {
  const results = (data: unknown) => {
    const card = readSnapshot(data);
    if (!card) return null;
    const subjects = card.subjects
      .map((s) => [s.subjectId, s.average, s.grades.map((g) => [g.score, g.maxScore])])
      .map((subject) => JSON.stringify(subject))
      .sort();
    return JSON.stringify([card.overallAverage, subjects]);
  };
  return results(stored) === results(draft);
}

/** One test of the term with the grade of the pupil, if any. */
export interface GradedEvaluation {
  title: string;
  date: Date;
  maxScore: number;
  subject: { id: string; name: string; coefficient: number };
  grades: Array<{ score: number }>;
}

/** The grades of the pupil by subject, in alphabetical order; tests without a grade are left out. */
function gradesBySubject(evaluations: readonly GradedEvaluation[]): SubjectGrades[] {
  const subjects = new Map<string, SubjectGrades>();
  for (const { subject, grades, title, date, maxScore } of evaluations) {
    const score = grades[0]?.score;
    const scaledScore = score === undefined ? null : scoreOutOf20({ score, maxScore });
    if (score === undefined || scaledScore === null) continue;

    const entry = subjects.get(subject.id) ?? {
      subjectId: subject.id,
      subjectName: subject.name,
      coefficient: subject.coefficient,
      grades: [],
    };
    subjects.set(subject.id, {
      ...entry,
      grades: [
        ...entry.grades,
        { evalTitle: title, date: date.toISOString(), score, maxScore, scaledScore },
      ],
    });
  }
  return [...subjects.values()].sort((a, b) => a.subjectName.localeCompare(b.subjectName, 'fr'));
}

/** What a report card would say if it were issued now. */
export function buildSnapshot({
  evaluations,
  ...identity
}: Pick<BulletinSnapshot, 'student' | 'period' | 'schoolName'> & {
  evaluations: readonly GradedEvaluation[];
}): BulletinSnapshot {
  const { subjects, overall } = computeAverages(gradesBySubject(evaluations));
  return {
    ...identity,
    subjects,
    overallAverage: overall,
    generatedAt: new Date().toISOString(),
  };
}
