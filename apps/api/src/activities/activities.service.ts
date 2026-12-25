import { matchesSearch } from '@ecole-saas/shared';
import { BadRequestException, Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { UserRole, type Prisma, type Student } from '@prisma/client';

import { childrenOf, schoolOf } from '../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { findActivity } from './activity-lookup';
import { toActivityDto, WITH_DETAILS } from './activity.mapper';
import type {
  ActivityResponseDto,
  CreateActivityDto,
  ListActivitiesQueryDto,
  ListActivitiesResponseDto,
  UpdateActivityDto,
} from './dto/activity.dto';

const STAFF_ROLES = [UserRole.TEACHER, UserRole.STAFF, UserRole.SCHOOL_ADMIN];

type Child = Pick<Student, 'id' | 'classId'>;

/** A choice sent by a form: undefined leaves it as it is, null or '' takes it away. */
type Choice = string | null | undefined;

function toInstant(chosen: Choice): Date | null | undefined {
  if (chosen === undefined) return undefined;
  return chosen ? new Date(chosen) : null;
}

/** What a parent is told about: what their children do, and what is open to the whole school. */
function concerning(children: readonly Child[]): Prisma.ActivityWhereInput[] {
  return [
    { participations: { some: { studentId: { in: children.map(({ id }) => id) } } } },
    { classId: { in: children.flatMap(({ classId }) => classId ?? []) } },
    { classId: null, participations: { none: {} } },
  ];
}

@Injectable()
export class ActivitiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /** The latest first; those without a date come after, the last added first. */
  async list(
    { search, page, pageSize }: ListActivitiesQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListActivitiesResponseDto> {
    const tenantId = schoolOf(user);
    const children =
      user.role === UserRole.PARENT ? await childrenOf(this.prisma, tenantId, user.id) : null;
    const where: Prisma.ActivityWhereInput = {
      tenantId,
      deletedAt: null,
      ...(search?.trim() ? { id: { in: await this.called(tenantId, search) } } : {}),
      ...(children ? { OR: concerning(children) } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.activity.findMany({
        where,
        include: WITH_DETAILS,
        orderBy: [
          { scheduledAt: { sort: 'desc', nulls: 'last' } },
          { createdAt: 'desc' },
          { id: 'asc' },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.activity.count({ where }),
    ]);
    const ids = rows.map(({ id }) => id);
    const joined = children && (await this.joinedBy(tenantId, children, ids));
    return {
      items: rows.map((row) =>
        toActivityDto(row, !joined || (row.report?.visibleToParent === true && joined.has(row.id))),
      ),
      total,
    };
  }

  /** Matched here rather than in SQL, which does not see through accents: « eveil » finds « Éveil ». */
  private async called(tenantId: string, search: string): Promise<string[]> {
    const activities = await this.prisma.activity.findMany({
      where: { tenantId, deletedAt: null },
      select: { id: true, name: true },
    });
    return activities.filter(({ name }) => matchesSearch(name, search.trim())).map(({ id }) => id);
  }

  async create(dto: CreateActivityDto, user: AuthenticatedUser): Promise<ActivityResponseDto> {
    const tenantId = schoolOf(user);
    const row = await this.prisma.activity.create({
      data: {
        id: createId(),
        tenantId,
        name: dto.name.trim(),
        description: dto.description ?? null,
        category: dto.category ?? 'OTHER',
        scheduledAt: toInstant(dto.scheduledAt),
        durationMin: dto.durationMin ?? null,
        location: dto.location ?? null,
        responsibleUserId: await this.checkResponsible(
          this.prisma,
          tenantId,
          dto.responsibleUserId,
        ),
        classId: await this.checkClass(this.prisma, tenantId, dto.classId),
      },
      include: WITH_DETAILS,
    });
    return toActivityDto(row, true);
  }

  async update(
    id: string,
    dto: UpdateActivityDto,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<ActivityResponseDto> {
    const tenantId = schoolOf(user);
    return this.prisma.$transaction(async (tx) => {
      const stored = await findActivity(tx, tenantId, id);
      const changes = {
        name: dto.name?.trim(),
        description: dto.description,
        category: dto.category,
        scheduledAt: toInstant(dto.scheduledAt),
        durationMin: dto.durationMin,
        location: dto.location,
        responsibleUserId: await this.checkResponsible(
          tx,
          tenantId,
          dto.responsibleUserId,
          stored.responsibleUserId,
        ),
        classId: await this.checkClass(tx, tenantId, dto.classId, stored.classId),
      };
      const row = await tx.activity.update({
        where: { id, tenantId },
        data: changes,
        include: WITH_DETAILS,
      });
      const { fields, values } = describeChanges(stored, changes, {
        show: [
          'name',
          'category',
          'scheduledAt',
          'durationMin',
          'location',
          'responsibleUserId',
          'classId',
        ],
        hide: ['description'],
      });
      if (fields.length > 0) {
        const metadata = { activityId: id, fields, values };
        const event = { action: 'activity.updated', resource: 'activity', metadata };
        await this.audit.record(event, user, meta, tx);
      }
      return toActivityDto(row, true);
    });
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta): Promise<void> {
    const tenantId = schoolOf(user);
    await this.prisma.$transaction(async (tx) => {
      const { name } = await findActivity(tx, tenantId, id);
      await tx.activity.update({ where: { id, tenantId }, data: { deletedAt: new Date() } });
      const metadata = { activityId: id, name };
      const event = { action: 'activity.deleted', resource: 'activity', metadata };
      await this.audit.record(event, user, meta, tx);
    });
  }

  /** Among these activities, those at least one of these children took part in. */
  private async joinedBy(
    tenantId: string,
    children: readonly Child[],
    activityIds: string[],
  ): Promise<Set<string>> {
    const rows = await this.prisma.activityParticipation.findMany({
      where: {
        tenantId,
        activityId: { in: activityIds },
        studentId: { in: children.map(({ id }) => id) },
      },
      select: { activityId: true },
    });
    return new Set(rows.map(({ activityId }) => activityId));
  }

  /**
   * A person newly put in charge must work at the school. The one already there
   * is taken away once they have left: no form can offer them any more.
   */
  private async checkResponsible(
    db: Prisma.TransactionClient,
    tenantId: string,
    chosen: Choice,
    current: string | null = null,
  ): Promise<Choice> {
    if (!chosen) return chosen === undefined ? undefined : null;
    const person = await db.user.findFirst({
      where: { id: chosen, tenantId, deletedAt: null, role: { in: STAFF_ROLES } },
      select: { id: true },
    });
    if (person) return person.id;
    if (chosen === current) return null;
    throw new BadRequestException({
      code: 'RESPONSIBLE_NOT_FOUND',
      message:
        "Le responsable choisi ne travaille pas dans votre établissement. Choisissez quelqu'un d'autre.",
    });
  }

  /** Same rule for the class. */
  private async checkClass(
    db: Prisma.TransactionClient,
    tenantId: string,
    chosen: Choice,
    current: string | null = null,
  ): Promise<Choice> {
    if (!chosen) return chosen === undefined ? undefined : null;
    const group = await db.class.findFirst({
      where: { id: chosen, tenantId, deletedAt: null },
      select: { id: true },
    });
    if (group) return group.id;
    if (chosen === current) return null;
    throw new BadRequestException({
      code: 'CLASS_NOT_FOUND',
      message: 'La classe choisie est introuvable. Choisissez-en une autre.',
    });
  }
}
