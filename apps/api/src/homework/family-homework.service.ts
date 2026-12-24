import { Injectable } from '@nestjs/common';
import { SubmissionStatus, type Prisma } from '@prisma/client';

import { childrenOf, schoolOf, type Child } from '../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { compareByName } from '../students/student-name-search';
import type {
  ChildHomeworkDto,
  ListChildHomeworkQueryDto,
  ListChildHomeworkResponseDto,
} from './dto/homework.dto';
import { OF_LIVE_CLASS } from './homework-access';
import { WITH_NAMES } from './homework.mapper';

interface Pupil extends Child {
  /** The last day the roll call found them in another class, if ever. */
  elsewhereUntil: Date | undefined;
}

function withAnswersOf(studentIds: string[]) {
  return {
    ...WITH_NAMES,
    submissions: {
      where: { studentId: { in: studentIds } },
      select: { studentId: true, status: true },
    },
  } satisfies Prisma.HomeworkInclude;
}

type FamilyHomework = Prisma.HomeworkGetPayload<{ include: ReturnType<typeof withAnswersOf> }>;

/**
 * What is asked of a pupil: the homework of their class since they joined it,
 * and all they ever handed in, whatever the class.
 */
function askedOf({ id: studentId, classId, elsewhereUntil }: Pupil): Prisma.HomeworkWhereInput {
  const handedIn = { submissions: { some: { studentId } } };
  if (!classId) return handedIn;
  const sinceJoining = elsewhereUntil ? { dueDate: { gt: elsewhereUntil } } : {};
  return { OR: [handedIn, { classId, ...sinceJoining }] };
}

/** The same rule, for a homework already read. */
function isAskedOf({ submissions, classId, dueDate }: FamilyHomework, pupil: Pupil): boolean {
  if (submissions.some(({ studentId }) => studentId === pupil.id)) return true;
  return classId === pupil.classId && !(pupil.elsewhereUntil && dueDate <= pupil.elsewhereUntil);
}

function toLine(homework: FamilyHomework, pupil: Pupil): ChildHomeworkDto {
  const answer = homework.submissions.find(({ studentId }) => studentId === pupil.id);
  return {
    id: homework.id,
    studentId: pupil.id,
    studentName: `${pupil.firstName} ${pupil.lastName}`,
    className: homework.class.name,
    subjectName: homework.subject?.name ?? null,
    title: homework.title,
    instructions: homework.instructions,
    attachmentUrl: homework.attachmentUrl,
    dueDate: homework.dueDate,
    status: answer?.status ?? SubmissionStatus.PENDING,
    recorded: answer !== undefined,
  };
}

/** Homework as the parents see it. */
@Injectable()
export class FamilyHomeworkService {
  constructor(private readonly prisma: PrismaService) {}

  /** The last due first, with one line for each child it is asked of. */
  async list(
    { page, pageSize }: ListChildHomeworkQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListChildHomeworkResponseDto> {
    const tenantId = schoolOf(user);
    const pupils = await this.pupilsOf(tenantId, user.id);
    if (pupils.length === 0) return { items: [], total: 0 };

    const known = { tenantId, deletedAt: null, ...OF_LIVE_CLASS };
    const [rows, counts] = await Promise.all([
      this.prisma.homework.findMany({
        where: { ...known, OR: pupils.map(askedOf) },
        include: withAnswersOf(pupils.map(({ id }) => id)),
        orderBy: [{ dueDate: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      Promise.all(
        pupils.map((pupil) =>
          this.prisma.homework.count({ where: { ...known, ...askedOf(pupil) } }),
        ),
      ),
    ]);
    return {
      items: rows.flatMap((row) =>
        pupils.filter((pupil) => isAskedOf(row, pupil)).map((pupil) => toLine(row, pupil)),
      ),
      total: counts.reduce((sum, count) => sum + count, 0),
    };
  }

  /**
   * The school does not write down the day a pupil changes class; the roll call
   * does. Without it, a newcomer would owe everything the class did before them.
   */
  private async pupilsOf(tenantId: string, parentUserId: string): Promise<Pupil[]> {
    const children = await childrenOf(this.prisma, tenantId, parentUserId);
    if (children.length === 0) return [];
    const lastDays = await this.prisma.attendance.groupBy({
      by: ['studentId'],
      where: {
        tenantId,
        OR: children.map(({ id, classId }) => ({ studentId: id, classId: { not: classId } })),
      },
      _max: { date: true },
    });
    const elsewhereUntil = new Map(
      lastDays.map(({ studentId, _max }) => [studentId, _max.date ?? undefined]),
    );
    return [...children]
      .sort(compareByName)
      .map((child) => ({ ...child, elsewhereUntil: elsewhereUntil.get(child.id) }));
  }
}
