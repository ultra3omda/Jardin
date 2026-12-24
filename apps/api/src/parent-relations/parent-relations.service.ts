import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type ParentStudent, Prisma, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { STUDENT_NOT_FOUND } from '../students/student-visibility';
import type {
  CreateParentRelationDto,
  ListParentRelationsQueryDto,
  ListParentRelationsResponseDto,
  ParentRelationResponseDto,
  ParentSummaryDto,
  UpdateParentRelationDto,
} from './dto/parent-relation.dto';
import { describeLink, ParentLinksService } from './parent-links.service';

/** `Student.parentEmail` is required: this is how a file says it has no contact address. */
const NO_CONTACT_ADDRESS = '';
const LINK_NOT_FOUND = {
  code: 'PARENT_RELATION_NOT_FOUND',
  message: "Ce lien entre le parent et l'élève n'existe plus.",
};

const LINK_INCLUDE = {
  parent: {
    select: {
      id: true,
      email: true,
      phone: true,
      firstName: true,
      lastName: true,
      deletedAt: true,
    },
  },
  student: { select: { id: true, firstName: true, lastName: true, classroom: true } },
} satisfies Prisma.ParentStudentInclude;

type LinkRow = ParentStudent &
  Partial<Prisma.ParentStudentGetPayload<{ include: typeof LINK_INCLUDE }>>;

/**
 * V3-A — Lien parent ↔ élève (N-N). C'est le lien qui donne accès à l'enfant,
 * partout dans l'application : le retirer retire l'accès.
 *
 * Authorization :
 *  - SCHOOL_ADMIN : full CRUD au sein de son tenant
 *  - TEACHER / STAFF : read only (sans l'adresse des parents pour un enseignant ; leur
 *    numéro n'est donné qu'à la direction, qui le lit déjà dans la liste des parents)
 *  - PARENT : read uniquement ses propres relations
 *  - SUPER_ADMIN : cross-tenant
 *
 * Invariants enforced :
 *  - parentUserId DOIT exister, role=PARENT, même tenant
 *  - studentId DOIT exister, même tenant
 *  - Unicité (parentUserId, studentId) au niveau DB
 */
@Injectable()
export class ParentRelationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly links: ParentLinksService,
    private readonly audit: AuditTrailService,
  ) {}

  async create(
    dto: CreateParentRelationDto,
    currentUser: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<ParentRelationResponseDto> {
    const { tenantId } = currentUser;
    if (!tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }

    const parent = await this.prisma.user.findFirst({
      where: { id: dto.parentUserId, tenantId, deletedAt: null },
      select: { id: true, role: true },
    });
    if (!parent) {
      throw new NotFoundException({
        code: 'PARENT_USER_NOT_FOUND',
        message: "Ce compte parent n'existe pas ou a été désactivé.",
      });
    }
    if (parent.role !== UserRole.PARENT) {
      throw new BadRequestException({
        code: 'USER_NOT_PARENT_ROLE',
        message: "Ce compte n'est pas un compte parent.",
      });
    }

    const student = await this.prisma.student.findFirst({
      where: { id: dto.studentId, tenantId, deletedAt: null },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException(STUDENT_NOT_FOUND);
    }

    const link = {
      tenantId,
      parentUserId: dto.parentUserId,
      studentId: dto.studentId,
      relationType: dto.relationType,
      isPrimaryContact: dto.isPrimaryContact ?? false,
    };
    try {
      const created = await this.prisma.$transaction((tx) =>
        this.links.open(tx, link, 'manual', { actor: currentUser, meta }),
      );
      return this.toResponse(created, currentUser);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new BadRequestException({
          code: 'PARENT_STUDENT_LINK_ALREADY_EXISTS',
          message: 'Ce parent est déjà lié à cet élève.',
        });
      }
      throw e;
    }
  }

  async list(
    query: ListParentRelationsQueryDto,
    currentUser: AuthenticatedUser,
  ): Promise<ListParentRelationsResponseDto> {
    if (!query.studentId && !query.parentUserId) {
      throw new BadRequestException({ code: 'STUDENT_ID_OR_PARENT_USER_ID_REQUIRED' });
    }

    let effectiveQuery: ListParentRelationsQueryDto = query;
    if (currentUser.role === UserRole.PARENT) {
      if (query.parentUserId && query.parentUserId !== currentUser.id) {
        throw new ForbiddenException({ code: 'PARENT_CAN_ONLY_LIST_OWN_RELATIONS' });
      }
      effectiveQuery = { ...query, parentUserId: currentUser.id };
    }

    const where: Prisma.ParentStudentWhereInput = {};
    if (effectiveQuery.studentId) where.studentId = effectiveQuery.studentId;
    if (effectiveQuery.parentUserId) {
      where.parentUserId = effectiveQuery.parentUserId;
      where.student = { deletedAt: null };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.parentStudent.findMany({
        where,
        include: LINK_INCLUDE,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.parentStudent.count({ where }),
    ]);

    return { items: items.map((r) => this.toResponse(r, currentUser)), total };
  }

  async update(
    id: string,
    dto: UpdateParentRelationDto,
    currentUser: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<ParentRelationResponseDto> {
    if (!currentUser.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }

    const existing = await this.prisma.parentStudent.findFirst({ where: { id } });
    if (!existing) {
      throw new NotFoundException(LINK_NOT_FOUND);
    }

    const changes = describeChanges(existing, dto, { show: ['relationType', 'isPrimaryContact'] });
    const updated = await this.prisma.$transaction(async (tx) => {
      await this.audit.record(
        {
          action: 'parent_link.updated',
          resource: 'parent_link',
          metadata: {
            relationId: id,
            parentUserId: existing.parentUserId,
            studentId: existing.studentId,
            ...changes,
          },
        },
        currentUser,
        meta,
        tx,
      );
      return tx.parentStudent.update({
        where: { id },
        data: { relationType: dto.relationType, isPrimaryContact: dto.isPrimaryContact },
      });
    });
    return this.toResponse(updated, currentUser);
  }

  async remove(id: string, currentUser: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    if (!currentUser.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }

    const existing = await this.prisma.parentStudent.findFirst({
      where: { id },
      include: {
        parent: { select: { email: true } },
        student: { select: { parentEmail: true } },
      },
    });
    if (!existing) {
      throw new NotFoundException(LINK_NOT_FOUND);
    }

    const { parent, student, ...link } = existing;
    await this.prisma.$transaction(async (tx) => {
      await tx.parentStudent.delete({ where: { id } });
      if (student.parentEmail.toLowerCase() === parent.email.toLowerCase()) {
        await this.replaceContactAddress(tx, link.studentId);
      }
      await this.audit.record(
        {
          action: 'parent_link.deleted',
          resource: 'parent_link',
          metadata: { ...describeLink(link), linkedAt: link.createdAt.toISOString() },
        },
        currentUser,
        meta,
        tx,
      );
    });
  }

  /**
   * The address of a removed parent leaves the file with them, for the one of a
   * parent who stays. Otherwise the school would go on writing to the wrong
   * person, and an account opened with that address would be linked again.
   */
  private async replaceContactAddress(
    tx: Prisma.TransactionClient,
    studentId: string,
  ): Promise<void> {
    const remaining = await tx.parentStudent.findFirst({
      where: { studentId, parent: { deletedAt: null } },
      orderBy: [{ isPrimaryContact: 'desc' }, { createdAt: 'asc' }],
      select: { parent: { select: { email: true } } },
    });
    await tx.student.update({
      where: { id: studentId },
      data: { parentEmail: remaining?.parent.email ?? NO_CONTACT_ADDRESS },
    });
  }

  private toResponse(row: LinkRow, viewer: AuthenticatedUser): ParentRelationResponseDto {
    return {
      id: row.id,
      parentUserId: row.parentUserId,
      studentId: row.studentId,
      relationType: row.relationType,
      isPrimaryContact: row.isPrimaryContact,
      createdAt: row.createdAt,
      ...(row.parent ? { parent: toParentSummary(row.parent, viewer) } : {}),
      ...(row.student ? { student: row.student } : {}),
    };
  }
}

function toParentSummary(
  { email, phone, deletedAt, ...parent }: NonNullable<LinkRow['parent']>,
  viewer: AuthenticatedUser,
): ParentSummaryDto {
  return {
    ...parent,
    isActive: deletedAt === null,
    ...(viewer.role === UserRole.TEACHER ? {} : { email }),
    ...(viewer.role === UserRole.SCHOOL_ADMIN ? { phone } : {}),
  };
}
