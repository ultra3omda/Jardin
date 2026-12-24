import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { type Class, Prisma, TenantType, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { CURRENT_STUDENT, rosterOf } from '../students/student-roster';
import { childrenOf } from '../students/student-visibility';
import { CLASS_NOT_FOUND } from './class-lookup';
import { releaseName, retiredName, withFreeName } from './class-names';
import {
  CLASS_DETAIL_INCLUDE,
  toAssignment,
  toClassDetail,
  toClassResponse,
} from './class-response';
import {
  type AssignTeacherDto,
  type ClassResponseDto,
  type ClassTeacherResponseDto,
  type CreateClassDto,
  type ListClassesResponseDto,
  type UpdateClassDto,
} from './dto/class.dto';
import { teacherOrThrow } from './teacher-check';

/** What somebody in charge of a class does there when nobody typed a subject. */
const GROUP_EDUCATOR = 'Éducatrice du groupe';
const HOMEROOM_TEACHER = 'Enseignant principal';

/**
 * V4 — Classes and the teachers assigned to them. Lessons are in TimetableService.
 *
 * Authorization:
 *  - SCHOOL_ADMIN : full CRUD
 *  - TEACHER / STAFF : read only
 *  - PARENT : read only, the classes of their children
 */
@Injectable()
export class ClassesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  // ───── Classes ─────

  async create(
    dto: CreateClassDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<ClassResponseDto> {
    const tenantId = tenantOf(user);
    const { name, level, schoolYear } = dto;
    const key = { tenantId, schoolYear, name };
    const created = await withFreeName(key, () =>
      this.prisma.$transaction(async (tx) => {
        await releaseName(tx, key);
        const row = await tx.class.create({ data: { id: createId(), ...key, level } });
        await this.trace(tx, 'class.created', factsOf(row), user, meta);
        return row;
      }),
    );
    return toClassResponse(created);
  }

  async list(
    user: AuthenticatedUser,
    schoolYear?: string,
    mine = false,
  ): Promise<ListClassesResponseDto> {
    const where: Prisma.ClassWhereInput = {
      tenantId: tenantOf(user),
      deletedAt: null,
      ...(schoolYear ? { schoolYear } : {}),
      ...visibleTo(user),
      ...(mine && user.role === UserRole.TEACHER
        ? { teachers: { some: { teacherUserId: user.id } } }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.class.findMany({
        where,
        orderBy: [{ schoolYear: 'desc' }, { level: 'asc' }, { name: 'asc' }],
        include: { _count: { select: { students: { where: CURRENT_STUDENT } } } },
      }),
      this.prisma.class.count({ where }),
    ]);
    return { items: items.map((row) => toClassResponse(row, row._count.students)), total };
  }

  async findById(id: string, user: AuthenticatedUser): Promise<ClassResponseDto> {
    const found = await this.prisma.class.findFirst({
      where: { id, tenantId: tenantOf(user), deletedAt: null, ...visibleTo(user) },
      include: CLASS_DETAIL_INCLUDE,
    });
    if (!found) throw new NotFoundException(CLASS_NOT_FOUND);
    return toClassDetail(found, user);
  }

  async update(
    id: string,
    dto: UpdateClassDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<ClassResponseDto> {
    const before = await this.findOwn(id, user);
    const { name = before.name, schoolYear = before.schoolYear, level } = dto;
    const key = { tenantId: before.tenantId, schoolYear, name };
    const isRenamed = name !== before.name;
    const isOtherYear = schoolYear !== before.schoolYear;
    const changes = describeChanges(before, dto, { show: ['name', 'level', 'schoolYear'] });

    const updated = await withFreeName(key, () =>
      this.prisma.$transaction(async (tx) => {
        if (isOtherYear) await refuseLockedYear(tx, before);
        if (isRenamed || isOtherYear) await releaseName(tx, key);
        if (isRenamed) {
          await tx.student.updateMany({
            where: { tenantId: before.tenantId, classId: id },
            data: { classroom: name },
          });
        }
        if (changes.fields.length > 0) {
          await this.trace(tx, 'class.updated', { classId: id, ...changes }, user, meta);
        }
        return tx.class.update({
          where: { id },
          data: { name: dto.name, level, schoolYear: dto.schoolYear },
        });
      }),
    );
    return toClassResponse(updated);
  }

  /** An empty class only: its pupils would vanish with it from every roster. */
  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    const schoolClass = await this.findOwn(id, user);
    await this.prisma.$transaction(async (tx) => {
      const studentCount = await tx.student.count({ where: rosterOf(schoolClass.tenantId, id) });
      if (studentCount > 0) throw notEmpty(studentCount);
      await tx.class.update({
        where: { id },
        data: { deletedAt: new Date(), name: await retiredName(tx, schoolClass) },
      });
      await this.trace(tx, 'class.deleted', factsOf(schoolClass), user, meta);
    });
  }

  // ───── Teacher assignments ─────

  async assignTeacher(
    classId: string,
    dto: AssignTeacherDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<ClassTeacherResponseDto> {
    const { tenantId } = await this.findOwn(classId, user);
    await teacherOrThrow(this.prisma, tenantId, dto.teacherUserId);
    const assignment = {
      classId,
      teacherUserId: dto.teacherUserId,
      subject: dto.subject || (await this.usualRole(tenantId)),
      isMainTeacher: dto.isMainTeacher ?? false,
    };

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        await this.trace(tx, 'class.teacher_assigned', assignment, user, meta);
        return tx.classTeacher.create({ data: { id: createId(), tenantId, ...assignment } });
      });
      return toAssignment(created);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new BadRequestException({
          code: 'TEACHER_ALREADY_ASSIGNED',
          message: 'Cet enseignant est déjà affecté à cette classe pour cette matière.',
        });
      }
      throw e;
    }
  }

  async unassignTeacher(
    assignmentId: string,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<void> {
    const existing = await this.prisma.classTeacher.findFirst({
      where: { id: assignmentId, tenantId: tenantOf(user) },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'ASSIGNMENT_NOT_FOUND',
        message: "Cette affectation n'existe plus.",
      });
    }
    const { classId, teacherUserId, subject, isMainTeacher } = existing;
    const details = { assignmentId, classId, teacherUserId, subject, isMainTeacher };
    await this.prisma.$transaction(async (tx) => {
      await tx.classTeacher.delete({ where: { id: assignmentId } });
      await this.trace(tx, 'class.teacher_removed', details, user, meta);
    });
  }

  // ───── Helpers ─────

  private trace(
    tx: Prisma.TransactionClient,
    action: string,
    metadata: Prisma.InputJsonObject,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<void> {
    return this.audit.record({ action, resource: 'class', metadata }, user, meta, tx);
  }

  private async findOwn(id: string, user: AuthenticatedUser): Promise<Class> {
    const found = await this.prisma.class.findFirst({
      where: { id, tenantId: tenantOf(user), deletedAt: null },
    });
    if (!found) throw new NotFoundException(CLASS_NOT_FOUND);
    return found;
  }

  /** A nursery has no subjects, and one teacher often has a whole primary class. */
  private async usualRole(tenantId: string): Promise<string> {
    const school = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { type: true },
    });
    return school?.type === TenantType.KINDERGARTEN ? GROUP_EDUCATOR : HOMEROOM_TEACHER;
  }
}

function tenantOf(user: AuthenticatedUser): string {
  if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
  return user.tenantId;
}

/** What the audit trail keeps of a class: once removed, it gives its name back. */
const factsOf = ({ id, name, level, schoolYear }: Class) => ({
  classId: id,
  name,
  level,
  schoolYear,
});

/** A parent never sees another class than those of their children, whatever they ask for. */
function visibleTo(user: AuthenticatedUser): Prisma.ClassWhereInput {
  if (user.role !== UserRole.PARENT) return {};
  return { students: { some: { ...childrenOf(user.id), deletedAt: null } } };
}

/** Marks and attendance belong to the year they were recorded in. */
async function refuseLockedYear(tx: Prisma.TransactionClient, schoolClass: Class): Promise<void> {
  const where = { tenantId: schoolClass.tenantId, classId: schoolClass.id };
  const record =
    (await tx.evaluation.findFirst({ where, select: { id: true } })) ??
    (await tx.attendance.findFirst({ where, select: { id: true } }));
  if (!record) return;
  throw new ConflictException({
    code: 'CLASS_YEAR_LOCKED',
    message:
      "L'année de cette classe ne peut plus changer : des évaluations ou des présences y sont déjà enregistrées.",
  });
}

function notEmpty(studentCount: number): ConflictException {
  const pupils = studentCount > 1 ? `${studentCount} élèves` : '1 élève';
  return new ConflictException({
    code: 'CLASS_NOT_EMPTY',
    studentCount,
    message: `Cette classe a encore ${pupils}. Changez-les de classe avant de la supprimer.`,
  });
}
