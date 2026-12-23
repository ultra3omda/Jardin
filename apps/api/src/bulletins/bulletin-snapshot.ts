import { computeAverages, scoreOutOf20 } from '../evaluations/averages';
import type { BulletinGradeEntryDto, BulletinSnapshotDto } from './dto/bulletin.dto';

/** One test of the term with the grade of the pupil, if any. */
export interface GradedEvaluation {
  title: string;
  date: Date;
  maxScore: number;
  subject: { id: string; name: string; coefficient: number };
  grades: Array<{ score: number }>;
}

interface SubjectGrades {
  subjectId: string;
  subjectName: string;
  coefficient: number;
  grades: BulletinGradeEntryDto[];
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

/** What a report card says, computed from the grades as they are now. */
export function buildSnapshot({
  evaluations,
  ...identity
}: Pick<BulletinSnapshotDto, 'student' | 'period' | 'schoolName'> & {
  evaluations: readonly GradedEvaluation[];
}): BulletinSnapshotDto {
  const { subjects, overall } = computeAverages(gradesBySubject(evaluations));
  return {
    ...identity,
    subjects,
    overallAverage: overall,
    generatedAt: new Date().toISOString(),
  };
}
