import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { findCurrentTerm } from '../grade-periods/current-term';
import { AVERAGE_SCALE, computeAverages, type ScoredGrade } from './averages';
import type { ChildGradesDto, TermDto } from './dto/evaluation.dto';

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

function schoolOf(user: AuthenticatedUser): string {
  if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
  return user.tenantId;
}

const toTerm = ({ id, name, schoolYear }: TermDto): TermDto => ({ id, name, schoolYear });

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
    const [links, term] = await Promise.all([
      this.prisma.parentStudent.findMany({
        where: { tenantId, parentUserId: user.id, student: { deletedAt: null } },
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
      }),
      gradePeriodId
        ? this.termOfSchool(tenantId, gradePeriodId)
        : findCurrentTerm(this.prisma, tenantId),
    ]);
    const children = links.map(({ student }) => student);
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
    if (!term) throw new NotFoundException({ code: 'PERIOD_NOT_FOUND' });
    return term;
  }
}
