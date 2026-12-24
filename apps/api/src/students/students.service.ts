import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RelationType, type Student, UserRole } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import type { OpenBalanceChoice } from '../billing/fees/dto/open-balance.dto';
import { settleOpenBalance } from '../billing/fees/leaving-balance';
import { schoolYearToday } from '../classes/class-lookup';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { type LinkAuthor, ParentLinksService } from '../parent-relations/parent-links.service';
import {
  type CreateStudentDto,
  type ListStudentsQueryDto,
  type UpdateStudentDto,
  WITHOUT_CLASS,
} from './dto/student.dto';
import type {
  ListStudentsResponseDto,
  MyChildDto,
  StudentResponseDto,
} from './dto/student-response.dto';
import {
  NO_CLASS,
  resolveMove,
  resolvePlacement,
  STUDENT_TRACE_RULES,
  type StudentChanges,
  toOptionalFields,
  toStudentChanges,
} from './student-changes';
import {
  fileAccess,
  FULL_ACCESS,
  STUDENT_FILE_INCLUDE,
  STUDENT_LIST_SELECT,
  toFile,
  toListItem,
} from './student-file';
import { listedAs, namedLike, STUDENT_NOT_FOUND, visibleStudentsWhere } from './student-visibility';
import { StudentsPhotoService } from './students-photo.service';

/**
 * V2 — Module Élèves : Service métier.
 * RBAC : SCHOOL_ADMIN full / TEACHER read tous tenant / PARENT read ses enfants
 * (lien ParentStudent, jamais l'adresse `parentEmail`) / STAFF read all. Ce que
 * chacun lit d'une fiche : `student-file.ts`.
 * Multi-tenant : tenantId auto-injecté via tenant.extension (TENANT_SCOPED_MODELS = ['Student',...]).
 */
@Injectable()
export class StudentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parentLinks: ParentLinksService,
    private readonly audit: AuditTrailService,
    private readonly photo: StudentsPhotoService,
  ) {}

  async create(
    dto: CreateStudentDto,
    currentUser: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<StudentResponseDto> {
    const { tenantId } = currentUser;
    if (!tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }

    // Parent obligatoire : le compte parent doit exister dans le tenant. On le
    // résout AVANT la transaction pour renvoyer une erreur claire et actionnable
    // (le front propose alors de créer le compte parent puis de réessayer).
    const parent = await this.parentLinks.findParent(this.prisma, tenantId, dto.parentEmail);
    if (!parent) {
      throw new BadRequestException({
        code: 'PARENT_ACCOUNT_NOT_FOUND',
        message:
          "Aucun compte parent pour cet email. Créez d'abord le compte parent, puis réessayez.",
      });
    }

    const studentId = createId();
    const student = await this.prisma.$transaction(async (tx) => {
      const placement = await resolvePlacement(tx, tenantId, dto);
      if (!placement) {
        throw new BadRequestException({
          code: 'CLASS_OR_CLASSROOM_REQUIRED',
          message: "Choisissez la classe de l'élève.",
        });
      }

      const created = await tx.student.create({
        data: {
          ...toOptionalFields(dto),
          ...placement,
          id: studentId,
          tenantId,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          dateOfBirth: new Date(dto.dateOfBirth),
          sex: dto.sex,
          enrollmentDate: dto.enrollmentDate ? new Date(dto.enrollmentDate) : new Date(),
          parentEmail: parent.email,
          siblingsCount: dto.siblingsCount ?? 0,
          country: dto.country ?? 'TN',
        },
        include: STUDENT_FILE_INCLUDE,
      });

      // Lien parent↔élève réel (ParentStudent), créé à la création de l'élève.
      // Premier rattachement ⇒ contact principal par défaut.
      const link = {
        tenantId,
        parentUserId: parent.id,
        studentId: created.id,
        relationType: dto.parentRelationType ?? RelationType.MOTHER,
        isPrimaryContact: true,
      };
      await this.parentLinks.open(tx, link, 'student_created', { actor: currentUser, meta });

      await this.audit.record(
        {
          action: 'student.created',
          resource: 'student',
          metadata: {
            studentId: created.id,
            classId: created.classId,
            classroom: created.classroom,
            parentUserId: parent.id,
          },
        },
        currentUser,
        meta,
        tx,
      );

      return created;
    });

    return toFile(student, FULL_ACCESS);
  }

  /** Lot démo parent — enfants rattachés au parent connecté, avec leur classe. */
  async myChildren(currentUser: AuthenticatedUser): Promise<MyChildDto[]> {
    if (!currentUser.tenantId) return [];
    const links = await this.prisma.parentStudent.findMany({
      where: {
        parentUserId: currentUser.id,
        tenantId: currentUser.tenantId,
        student: { deletedAt: null },
      },
      include: { student: { include: STUDENT_FILE_INCLUDE } },
      orderBy: { createdAt: 'asc' },
    });
    return links.map((l) => ({
      id: l.student.id,
      firstName: l.student.firstName,
      lastName: l.student.lastName,
      classId: l.student.classId ?? null,
      className: l.student.class?.name ?? null,
      classLevel: l.student.class?.level ?? null,
      photoUrl: l.student.photoUrl ?? null,
    }));
  }

  async list(
    query: ListStudentsQueryDto,
    currentUser: AuthenticatedUser,
  ): Promise<ListStudentsResponseDto> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;
    const where: Prisma.StudentWhereInput = {
      ...visibleStudentsWhere(currentUser),
      ...listedAs(query.status, currentUser),
      ...namedLike(query.search),
      ...(await this.inClass(query, currentUser)),
    };

    const [rows, total] = await Promise.all([
      this.prisma.student.findMany({
        where,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: STUDENT_LIST_SELECT,
      }),
      this.prisma.student.count({ where }),
    ]);

    return {
      items: rows.map((r) => toListItem(r, currentUser)),
      total,
      page,
      pageSize,
    };
  }

  /** By id. A screen that only knows a name gets the class it has this year. */
  private async inClass(
    { classId, classroom }: ListStudentsQueryDto,
    { tenantId }: AuthenticatedUser,
  ): Promise<Prisma.StudentWhereInput> {
    const id = classId?.trim();
    if (id) return { classId: id === WITHOUT_CLASS ? null : id };

    const name = classroom?.trim();
    if (!name || !tenantId) return {};
    const schoolYear = await schoolYearToday(this.prisma, tenantId);
    return { class: { name, schoolYear, deletedAt: null } };
  }

  async getById(id: string, currentUser: AuthenticatedUser): Promise<StudentResponseDto> {
    if (!currentUser.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    const student = await this.prisma.student.findFirst({
      where: {
        id,
        tenantId: currentUser.tenantId,
        // The direction opens the file of an archived pupil, to read it or bring them back.
        ...(currentUser.role === UserRole.SCHOOL_ADMIN ? {} : { deletedAt: null }),
      },
      include: STUDENT_FILE_INCLUDE,
    });
    if (!student) {
      throw new NotFoundException(STUDENT_NOT_FOUND);
    }
    if (currentUser.role === UserRole.PARENT) {
      const link = await this.prisma.parentStudent.findFirst({
        where: { tenantId: currentUser.tenantId, parentUserId: currentUser.id, studentId: id },
        select: { id: true },
      });
      if (!link) {
        throw new ForbiddenException({
          code: 'STUDENT_NOT_OWNED_BY_PARENT',
          message: "Cet élève n'est pas rattaché à votre compte.",
        });
      }
    }
    return toFile(student, await fileAccess(this.prisma, student, currentUser));
  }

  async update(
    id: string,
    dto: UpdateStudentDto,
    currentUser: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<StudentResponseDto> {
    if (!currentUser.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    const existing = await this.prisma.student.findFirst({
      where: { id, tenantId: currentUser.tenantId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException(STUDENT_NOT_FOUND);
    }
    this.photo.assertOwn(dto.photoUrl, existing);

    const updated = await this.prisma.$transaction(async (tx) => {
      const changes: StudentChanges = {
        ...toStudentChanges(dto),
        ...(await resolveMove(tx, existing, dto)),
      };
      const next = await tx.student.update({
        where: { id },
        data: changes,
        include: STUDENT_FILE_INCLUDE,
      });
      await this.linkNewContact(tx, existing, next.parentEmail, dto.parentRelationType, {
        actor: currentUser,
        meta,
      });

      const { fields, values } = describeChanges(existing, changes, STUDENT_TRACE_RULES);
      if (fields.length > 0) {
        await this.audit.record(
          {
            action: 'student.updated',
            resource: 'student',
            metadata: { studentId: id, fields, values },
          },
          currentUser,
          meta,
          tx,
        );
      }
      return next;
    });

    return toFile(updated, FULL_ACCESS);
  }

  /**
   * A new contact address opens the file to the parent account that uses it, if
   * there is one. The parent who was there keeps their link: taking an access
   * away is a decision of its own, made in the list of the child's parents.
   */
  private async linkNewContact(
    tx: Prisma.TransactionClient,
    before: Student,
    address: string,
    relationType: RelationType | undefined,
    author: LinkAuthor,
  ): Promise<void> {
    if (address === before.parentEmail) return;

    const parent = await this.parentLinks.findParent(tx, before.tenantId, address);
    if (!parent) return;
    await this.parentLinks.openIfMissing(
      tx,
      parent,
      before.id,
      'student_updated',
      author,
      relationType,
    );
  }

  /** `openBalance` says what becomes of what the pupil owes: refused without it when there is some. */
  async softDelete(
    id: string,
    currentUser: AuthenticatedUser,
    meta: RequestMeta = {},
    openBalance?: OpenBalanceChoice,
  ): Promise<void> {
    if (!currentUser.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    const existing = await this.prisma.student.findFirst({
      where: { id, tenantId: currentUser.tenantId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException(STUDENT_NOT_FOUND);
    }

    await this.prisma.$transaction(async (tx) => {
      const { tenantId } = existing;
      const owed = await settleOpenBalance(tx, { tenantId, studentId: id, choice: openBalance });
      await tx.student.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          id: createId(),
          action: 'student.deleted',
          resource: 'student',
          tenantId: existing.tenantId,
          userId: currentUser.id,
          metadata: { studentId: id, ...(owed && { openBalance, ...owed }) },
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      });
    });
  }

  /**
   * Brings an archived pupil back, with everything that was theirs. Only a class
   * deleted in the meantime cannot be given back.
   */
  async restore(
    id: string,
    currentUser: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<StudentResponseDto> {
    if (!currentUser.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    const archived = await this.prisma.student.findFirst({
      where: { id, tenantId: currentUser.tenantId, deletedAt: { not: null } },
      select: { class: { select: { deletedAt: true } } },
    });
    if (!archived) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: "Cet élève n'est pas dans les archives.",
      });
    }

    const restored = await this.prisma.$transaction(async (tx) => {
      await this.audit.record(
        { action: 'student.restored', resource: 'student', metadata: { studentId: id } },
        currentUser,
        meta,
        tx,
      );
      return tx.student.update({
        where: { id },
        data: { deletedAt: null, ...(archived.class?.deletedAt ? NO_CLASS : {}) },
        include: STUDENT_FILE_INCLUDE,
      });
    });
    return toFile(restored, FULL_ACCESS);
  }
}
