import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { HOMEROOM_TEACHER } from '../classes/whole-class';
import { PrismaService } from '../common/prisma/prisma.service';
import { findCurrentTerm } from '../grade-periods/current-term';
import { CURRENT_STUDENT } from '../students/student-roster';
import { AVERAGE_SCALE, averageText, computeAverages, type ScoredGrade } from './averages';
import type {
  AdminClassPerfDto,
  ChildGradesDto,
  ClassEvalStatsDto,
  TermDto,
} from './dto/evaluation.dto';
import { schoolOf } from './gradebook-access';
import { refuse } from './gradebook-refusals';

interface SubjectRef {
  id: string;
  name: string;
  emoji?: string | null;
  coefficient: number;
}

/** The grades of each subject, by subject id and in alphabetical order. */
function gradesBySubject<R extends { subject: SubjectRef }>(
  rows: readonly R[],
  gradesOf: (row: R) => ScoredGrade[],
): (SubjectRef & { grades: ScoredGrade[] })[] {
  const subjects = new Map<string, SubjectRef & { grades: ScoredGrade[] }>();
  for (const row of rows) {
    const known = subjects.get(row.subject.id) ?? { ...row.subject, grades: [] };
    subjects.set(row.subject.id, { ...known, grades: [...known.grades, ...gradesOf(row)] });
  }
  return [...subjects.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

const toTerm = ({ id, name, schoolYear }: TermDto): TermDto => ({ id, name, schoolYear });

/** Grades of the pupils who are, or were, really there: not those of a record the office removed. */
const LIVING_GRADES = { student: { deletedAt: null } } satisfies Prisma.GradeWhereInput;

/** The classes of the term's year, and any other one that is tested in this term. */
const classesOf = (term: TermDto) =>
  ({
    deletedAt: null,
    OR: [{ schoolYear: term.schoolYear }, { evaluations: { some: { gradePeriodId: term.id } } }],
  }) satisfies Prisma.ClassWhereInput;

const scoredGrades = (test: { maxScore: number; grades: { score: number }[] }): ScoredGrade[] =>
  test.grades.map(({ score }) => ({ score, maxScore: test.maxScore }));

/** What families and the school read from the gradebook, with the averages of `averages.ts`. */
@Injectable()
export class GradeStatisticsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * PARENT — the averages of each of their children in one term, the current one
   * by default. Grades follow the pupil, not the class: those received before a
   * change of class count, and a class name reused every year plays no part.
   */
  async forParent(user: AuthenticatedUser, gradePeriodId?: string): Promise<ChildGradesDto[]> {
    const tenantId = schoolOf(user);
    const [children, term] = await Promise.all([
      this.childrenOf(tenantId, user.id),
      gradePeriodId
        ? this.termOfSchool(tenantId, gradePeriodId)
        : findCurrentTerm(this.prisma, tenantId),
    ]);
    const evaluations = term ? await this.testsOf(tenantId, term.id, children) : [];

    return children.map((child) => {
      const gradesOf = (test: (typeof evaluations)[number]): ScoredGrade[] =>
        test.grades
          .filter((grade) => grade.studentId === child.id)
          .map(({ score }) => ({ score, maxScore: test.maxScore }));
      // A subject already tested in the class shows up before the child has a grade in it.
      const own = evaluations.filter(
        (test) => test.classId === child.classId || gradesOf(test).length > 0,
      );
      const { subjects, overall } = computeAverages(gradesBySubject(own, gradesOf));
      return {
        studentId: child.id,
        childName: `${child.firstName} ${child.lastName}`,
        className: child.class?.name ?? child.classroom,
        period: term && toTerm(term),
        subjects: subjects.map(({ id, name, emoji, coefficient, average }) => ({
          subjectId: id,
          subjectName: name,
          subjectEmoji: emoji ?? undefined,
          grade: average,
          outOf: AVERAGE_SCALE,
          coefficient,
        })),
        average: overall,
      };
    });
  }

  /** TEACHER — for each class and subject in their charge, how far the grades of the term are. */
  async forTeacher(user: AuthenticatedUser): Promise<ClassEvalStatsDto[]> {
    const tenantId = schoolOf(user);
    const term = await findCurrentTerm(this.prisma, tenantId);
    if (!term) return [];
    const charges = await this.prisma.classTeacher.findMany({
      where: { tenantId, teacherUserId: user.id, class: classesOf(term) },
      select: {
        subject: true,
        class: {
          select: {
            id: true,
            name: true,
            students: { where: CURRENT_STUDENT, select: { id: true } },
          },
        },
      },
      orderBy: [{ class: { name: 'asc' } }, { subject: 'asc' }],
    });
    // An assignment names its subject in plain text, or says that it covers them all.
    const tests = await this.prisma.evaluation.findMany({
      where: {
        tenantId,
        gradePeriodId: term.id,
        OR: charges.map(({ subject, class: { id: classId } }) => ({
          classId,
          ...(subject === HOMEROOM_TEACHER ? {} : { subject: { name: subject } }),
        })),
      },
      select: {
        classId: true,
        maxScore: true,
        subject: { select: { id: true, name: true, coefficient: true } },
        grades: { where: LIVING_GRADES, select: { studentId: true, score: true } },
      },
    });

    return charges.map(({ subject, class: { id, name, students } }) => {
      const own = tests.filter(
        (test) =>
          test.classId === id && (subject === HOMEROOM_TEACHER || test.subject.name === subject),
      );
      const graded = new Set(own.flatMap((test) => test.grades.map(({ studentId }) => studentId)));
      return {
        classId: id,
        className: name,
        subjectName: subject,
        period: toTerm(term),
        average: computeAverages(gradesBySubject(own, scoredGrades)).overall,
        studentCount: students.length,
        doneCount: students.filter((pupil) => graded.has(pupil.id)).length,
      };
    });
  }

  /** SCHOOL_ADMIN — one row per class: general average, best subject and number of pupils. */
  async forDirection(user: AuthenticatedUser): Promise<AdminClassPerfDto[]> {
    const tenantId = schoolOf(user);
    const term = await findCurrentTerm(this.prisma, tenantId);
    if (!term) return [];
    const [classes, tests] = await Promise.all([
      this.prisma.class.findMany({
        where: { tenantId, ...classesOf(term) },
        select: {
          id: true,
          name: true,
          _count: { select: { students: { where: CURRENT_STUDENT } } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.evaluation.findMany({
        where: { tenantId, gradePeriodId: term.id },
        select: {
          classId: true,
          maxScore: true,
          subject: { select: { id: true, name: true, coefficient: true } },
          grades: { where: LIVING_GRADES, select: { score: true } },
        },
      }),
    ]);

    return classes.map(({ id, name, _count }) => {
      const own = tests.filter((test) => test.classId === id);
      const { subjects, overall } = computeAverages(gradesBySubject(own, scoredGrades));
      const [best] = subjects
        .filter(({ average }) => average !== null)
        .sort((a, b) => (b.average ?? 0) - (a.average ?? 0));
      return {
        classId: id,
        className: name,
        period: toTerm(term),
        overall,
        topSubject: best ? `${best.name} ${averageText(best.average ?? 0)}` : '',
        studentCount: _count.students,
      };
    });
  }

  private async childrenOf(tenantId: string, parentUserId: string) {
    const links = await this.prisma.parentStudent.findMany({
      where: { tenantId, parentUserId, student: { deletedAt: null } },
      select: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            classroom: true,
            classId: true,
            class: { select: { name: true } },
          },
        },
      },
      orderBy: { student: { firstName: 'asc' } },
    });
    return links.map(({ student }) => student);
  }

  /** The tests of the term where one of these pupils has a grade, or given to their class. */
  private testsOf(
    tenantId: string,
    gradePeriodId: string,
    pupils: readonly { id: string; classId: string | null }[],
  ) {
    const studentId = { in: pupils.map(({ id }) => id) };
    const classIds = pupils.map(({ classId }) => classId).filter((id) => id !== null);
    return this.prisma.evaluation.findMany({
      where: {
        tenantId,
        gradePeriodId,
        OR: [{ grades: { some: { studentId } } }, { classId: { in: classIds } }],
      },
      select: {
        classId: true,
        maxScore: true,
        subject: { select: { id: true, name: true, emoji: true, coefficient: true } },
        grades: { where: { studentId }, select: { studentId: true, score: true } },
      },
    });
  }

  private async termOfSchool(tenantId: string, id: string): Promise<TermDto> {
    const term = await this.prisma.gradePeriod.findFirst({ where: { id, tenantId } });
    if (!term) throw refuse.periodNotFound();
    return term;
  }
}
