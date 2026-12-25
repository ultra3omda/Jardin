import { type Class, type ClassTeacher, Prisma, type TimeSlot, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { CURRENT_STUDENT } from '../students/student-roster';
import type {
  ClassResponseDto,
  ClassTeacherResponseDto,
  TeacherSummary,
  TimeSlotResponseDto,
} from './dto/class.dto';

type Reader = Pick<AuthenticatedUser, 'role'>;

const TEACHER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  deletedAt: true,
} satisfies Prisma.UserSelect;

type TeacherRow = Prisma.UserGetPayload<{ select: typeof TEACHER_SELECT }>;

export const CLASS_DETAIL_INCLUDE = {
  teachers: { include: { teacher: { select: TEACHER_SELECT } } },
  timeSlots: {
    include: { teacher: { select: TEACHER_SELECT } },
    orderBy: [{ dayOfWeek: 'asc' }, { periodStart: 'asc' }],
  },
} satisfies Prisma.ClassInclude;

type ClassDetailRow = Prisma.ClassGetPayload<{ include: typeof CLASS_DETAIL_INCLUDE }>;

/** What the list says of a class beside its name: see `toListedClass`. */
export const CLASS_LIST_INCLUDE = {
  _count: {
    select: {
      students: { where: CURRENT_STUDENT },
      timeSlots: { where: { teacher: { deletedAt: { not: null } } } },
    },
  },
} satisfies Prisma.ClassInclude;

type ListedClassRow = Prisma.ClassGetPayload<{ include: typeof CLASS_LIST_INCLUDE }>;

/**
 * A teacher as one reader sees them. Families get the name, not the address, which
 * is also what the teacher signs in with. Somebody whose account is closed is shown
 * to the direction only, who has their lessons to hand over; to everybody else the
 * lesson has no teacher yet.
 */
function toTeacher(teacher: TeacherRow | null, reader: Reader): TeacherSummary | null {
  if (!teacher) return null;
  const { id, email, firstName, lastName, deletedAt } = teacher;
  const isActive = deletedAt === null;
  if (!isActive && reader.role !== UserRole.SCHOOL_ADMIN) return null;
  return {
    id,
    firstName,
    lastName,
    isActive,
    ...(reader.role === UserRole.PARENT ? {} : { email }),
  };
}

export function toClassResponse(row: Class): ClassResponseDto {
  return {
    id: row.id,
    name: row.name,
    level: row.level,
    schoolYear: row.schoolYear,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** The lessons of a closed account are told to the direction alone, like its name above. */
export function toListedClass(row: ListedClassRow, reader: Reader): ClassResponseDto {
  const { students: studentCount, timeSlots: lessonsToReassign } = row._count;
  return {
    ...toClassResponse(row),
    studentCount,
    ...(reader.role === UserRole.SCHOOL_ADMIN ? { lessonsToReassign } : {}),
  };
}

export function toClassDetail(row: ClassDetailRow, reader: Reader): ClassResponseDto {
  const teachers = row.teachers.flatMap((assignment) => {
    const teacher = toTeacher(assignment.teacher, reader);
    return teacher ? [{ ...toAssignment(assignment), teacher }] : [];
  });
  const timeSlots = row.timeSlots.map((lesson) => {
    const teacher = toTeacher(lesson.teacher, reader);
    return { ...toLesson(lesson), teacherUserId: teacher?.id ?? null, teacher };
  });
  return { ...toClassResponse(row), teachers, timeSlots };
}

export function toAssignment(row: ClassTeacher): ClassTeacherResponseDto {
  return {
    id: row.id,
    classId: row.classId,
    teacherUserId: row.teacherUserId,
    subject: row.subject,
    isMainTeacher: row.isMainTeacher,
    createdAt: row.createdAt,
  };
}

export function toLesson(row: TimeSlot): TimeSlotResponseDto {
  return {
    id: row.id,
    classId: row.classId,
    dayOfWeek: row.dayOfWeek,
    periodStart: row.periodStart,
    periodEnd: row.periodEnd,
    subject: row.subject,
    teacherUserId: row.teacherUserId,
    room: row.room,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
