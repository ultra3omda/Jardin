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
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { type LinkAuthor, ParentLinksService } from '../parent-relations/parent-links.service';
import type {
  CreateStudentDto,
  ListStudentsQueryDto,
  ListStudentsResponseDto,
  MyChildDto,
  StudentResponseDto,
  UpdateStudentDto,
} from './dto/student.dto';
import { STUDENT_TRACE_RULES, type StudentChanges, toStudentChanges } from './student-changes';
import { visibleStudentsWhere } from './student-visibility';

/** Lot 3 — résumé de la classe rattachée joint à chaque réponse élève. */
const STUDENT_CLASS_INCLUDE = {
  class: { select: { id: true, name: true, level: true } },
} satisfies Prisma.StudentInclude;

type StudentWithClass = Prisma.StudentGetPayload<{ include: typeof STUDENT_CLASS_INCLUDE }>;

/**
 * V2 — Module Élèves : Service métier.
 * RBAC : SCHOOL_ADMIN full / TEACHER read tous tenant / PARENT read ses enfants
 * (lien ParentStudent, jamais l'adresse `parentEmail`) / STAFF read all.
 * Multi-tenant : tenantId auto-injecté via tenant.extension (TENANT_SCOPED_MODELS = ['Student',...]).
 */
@Injectable()
export class StudentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parentLinks: ParentLinksService,
    private readonly audit: AuditTrailService,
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
      const assignment = await this.resolveClassAssignment(tx, tenantId, dto);
      if (!assignment) {
        throw new BadRequestException({ code: 'CLASS_OR_CLASSROOM_REQUIRED' });
      }

      const created = await tx.student.create({
        data: {
          id: studentId,
          tenantId,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          dateOfBirth: new Date(dto.dateOfBirth),
          sex: dto.sex,
          nationality: dto.nationality ?? null,
          classroom: assignment.classroom,
          classId: assignment.classId,
          enrollmentDate: dto.enrollmentDate ? new Date(dto.enrollmentDate) : new Date(),
          previousSchooling: dto.previousSchooling ?? null,
          parentEmail: parent.email,
          siblingsCount: dto.siblingsCount ?? 0,
          addressLine: dto.addressLine ?? null,
          city: dto.city ?? null,
          postalCode: dto.postalCode ?? null,
          country: dto.country ?? 'TN',
          motherTongue: dto.motherTongue ?? null,
          medicalNotes: dto.medicalNotes ?? null,
          photoUrl: dto.photoUrl ?? null,
        },
        include: STUDENT_CLASS_INCLUDE,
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

    return this.toResponse(student);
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
      include: { student: { include: STUDENT_CLASS_INCLUDE } },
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
    const search = query.search?.trim();
    const classroom = query.classroom?.trim();
    const classId = query.classId?.trim();

    const where: Prisma.StudentWhereInput = {
      ...visibleStudentsWhere(currentUser),
      ...(classId ? { classId } : {}),
      ...(classroom ? { classroom } : {}),
      // Word by word: a full name spans two columns, whatever the order it is typed in.
      ...(search
        ? {
            AND: search.split(/\s+/).map((word) => ({
              OR: [
                { firstName: { contains: word, mode: 'insensitive' as const } },
                { lastName: { contains: word, mode: 'insensitive' as const } },
              ],
            })),
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.student.findMany({
        where,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: STUDENT_CLASS_INCLUDE,
      }),
      this.prisma.student.count({ where }),
    ]);

    return {
      items: rows.map((r) => this.toResponse(r)),
      total,
      page,
      pageSize,
    };
  }

  async getById(id: string, currentUser: AuthenticatedUser): Promise<StudentResponseDto> {
    if (!currentUser.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    const student = await this.prisma.student.findFirst({
      where: { id, tenantId: currentUser.tenantId, deletedAt: null },
      include: STUDENT_CLASS_INCLUDE,
    });
    if (!student) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }
    if (currentUser.role === UserRole.PARENT) {
      const link = await this.prisma.parentStudent.findFirst({
        where: { tenantId: currentUser.tenantId, parentUserId: currentUser.id, studentId: id },
        select: { id: true },
      });
      if (!link) {
        throw new ForbiddenException({ code: 'STUDENT_NOT_OWNED_BY_PARENT' });
      }
    }
    return this.toResponse(student);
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
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      // Lot 3 — si classId ou classroom change, on re-résout la classe et on
      // garde `classroom` synchronisé avec le nom de la classe rattachée.
      const assignment =
        dto.classId !== undefined || dto.classroom !== undefined
          ? await this.resolveClassAssignment(tx, existing.tenantId, dto)
          : null;
      const changes: StudentChanges = { ...toStudentChanges(dto), ...assignment };

      const next = await tx.student.update({
        where: { id },
        data: changes,
        include: STUDENT_CLASS_INCLUDE,
      });
      await this.linkNewContact(tx, existing, next.parentEmail, dto.parentRelationType, {
        actor: currentUser,
        meta,
      });
      await this.audit.record(
        {
          action: 'student.updated',
          resource: 'student',
          metadata: { studentId: id, ...describeChanges(existing, changes, STUDENT_TRACE_RULES) },
        },
        currentUser,
        meta,
        tx,
      );

      return next;
    });

    return this.toResponse(updated);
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

  async softDelete(
    id: string,
    currentUser: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<void> {
    if (!currentUser.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    const existing = await this.prisma.student.findFirst({
      where: { id, tenantId: currentUser.tenantId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }

    await this.prisma.$transaction(async (tx) => {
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
          metadata: { studentId: id },
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      });
    });
  }

  // ===== Private =====

  /**
   * Lot 3 — résout la classe d'un élève à partir de `classId` (prioritaire) ou
   * du nom `classroom`. Renvoie toujours un `classroom` synchronisé avec le nom
   * de la classe quand un `classId` est résolu. Retourne `null` si ni l'un ni
   * l'autre n'est fourni (le caller décide si c'est une erreur).
   */
  private async resolveClassAssignment(
    tx: Prisma.TransactionClient,
    tenantId: string,
    input: { classId?: string; classroom?: string },
  ): Promise<{ classId: string | null; classroom: string } | null> {
    const classId = input.classId?.trim();
    if (classId) {
      const cls = await tx.class.findFirst({
        where: { id: classId, tenantId, deletedAt: null },
        select: { id: true, name: true },
      });
      if (!cls) {
        throw new BadRequestException({ code: 'CLASS_NOT_FOUND' });
      }
      return { classId: cls.id, classroom: cls.name };
    }

    const classroom = input.classroom?.trim();
    if (classroom) {
      // Résolution best-effort par nom (année scolaire la plus récente). `classId`
      // reste null si aucune classe ne correspond — l'élève garde son `classroom` texte.
      const cls = await tx.class.findFirst({
        where: { tenantId, name: classroom, deletedAt: null },
        orderBy: { schoolYear: 'desc' },
        select: { id: true },
      });
      return { classId: cls?.id ?? null, classroom };
    }

    return null;
  }

  private toResponse(row: StudentWithClass): StudentResponseDto {
    return {
      id: row.id,
      tenantId: row.tenantId,
      firstName: row.firstName,
      lastName: row.lastName,
      dateOfBirth: row.dateOfBirth.toISOString().slice(0, 10),
      sex: row.sex,
      nationality: row.nationality,
      classroom: row.classroom,
      classId: row.classId,
      class: row.class ? { id: row.class.id, name: row.class.name, level: row.class.level } : null,
      enrollmentDate: row.enrollmentDate.toISOString().slice(0, 10),
      previousSchooling: row.previousSchooling,
      parentEmail: row.parentEmail,
      siblingsCount: row.siblingsCount,
      addressLine: row.addressLine,
      city: row.city,
      postalCode: row.postalCode,
      country: row.country,
      motherTongue: row.motherTongue,
      medicalNotes: row.medicalNotes,
      photoUrl: row.photoUrl,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
