import { DEFAULT_TIME_ZONE, dayRangeIn } from '@ecole-saas/shared';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { UserRole, type Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { DemoSchoolsService } from '../../common/demo/demo-schools.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  type ActivityPersonDto,
  DEFAULT_PAGE_SIZE,
  type SchoolActivityDto,
  type SchoolActivityPageDto,
  type SchoolActivityQueryDto,
} from './dto/school-activity.dto';
import { detailsForSchool, idsIn } from './trace-details';

/**
 * Open pages renew their session by themselves, several times an hour: nobody does it. The
 * visits of a public demonstration are for Klasso: they would hide what its team did.
 */
const LEFT_OUT = [
  { action: { startsWith: 'auth.refresh' } },
  { action: 'demo.login' },
] satisfies Prisma.AuditLogWhereInput[];

const PERSON = { id: true, firstName: true, lastName: true } satisfies Prisma.UserSelect;
const WITH_ACTOR = {
  user: { select: { ...PERSON, role: true, tenantId: true } },
} satisfies Prisma.AuditLogInclude;

type Trace = Prisma.AuditLogGetPayload<{ include: typeof WITH_ACTOR }>;

/** Who did what at a school, for its director. */
@Injectable()
export class SchoolActivityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly demoSchools: DemoSchoolsService,
  ) {}

  async list(
    user: AuthenticatedUser,
    query: SchoolActivityQueryDto,
  ): Promise<SchoolActivityPageDto> {
    const tenantId = schoolOf(user);
    const { page = 1, pageSize = DEFAULT_PAGE_SIZE } = query;
    const where = await this.whatIsAsked(tenantId, query);
    const [traces, total, isDemo] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: WITH_ACTOR,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.auditLog.count({ where }),
      this.demoSchools.isDemo(tenantId),
    ]);
    const items = traces.map((trace) => toActivity(trace, { tenantId, isDemo }));
    const ids = items.flatMap(({ details }) => idsIn(details as Prisma.JsonObject));
    return { items, names: await this.namesOf(tenantId, ids), total, page, pageSize };
  }

  async people(user: AuthenticatedUser): Promise<ActivityPersonDto[]> {
    const tenantId = schoolOf(user);
    const people = await this.prisma.user.findMany({
      where: { tenantId, auditLogs: { some: { tenantId, NOT: LEFT_OUT } } },
      select: { ...PERSON, role: true },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });
    return people.map(({ id, role, ...person }) => ({ id, name: fullName(person), role }));
  }

  private async whatIsAsked(
    tenantId: string,
    { personId, action, from, to }: SchoolActivityQueryDto,
  ): Promise<Prisma.AuditLogWhereInput> {
    const school = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { timezone: true },
    });
    const timeZone = school?.timezone ?? DEFAULT_TIME_ZONE;
    return {
      tenantId,
      NOT: LEFT_OUT,
      ...(personId && { userId: personId }),
      ...(action && { action: { startsWith: action } }),
      createdAt: {
        ...(from && { gte: dayRangeIn(timeZone, from).start }),
        ...(to && { lt: dayRangeIn(timeZone, to).end }),
      },
    };
  }

  /**
   * What the things mentioned in the traces are called: an id means nothing to a
   * director. Archived ones too, since they are often what is looked for.
   */
  private async namesOf(tenantId: string, ids: string[]): Promise<Record<string, string>> {
    if (ids.length === 0) return {};
    const where = { tenantId, id: { in: [...new Set(ids)] } };
    const [pupils, accounts, classes, subjects, terms, suppliers, tests] = await Promise.all([
      this.prisma.student.findMany({ where, select: PERSON }),
      this.prisma.user.findMany({ where, select: PERSON }),
      this.prisma.class.findMany({ where, select: { id: true, name: true } }),
      this.prisma.subject.findMany({ where, select: { id: true, name: true } }),
      this.prisma.gradePeriod.findMany({ where, select: { id: true, name: true } }),
      this.prisma.supplier.findMany({ where, select: { id: true, name: true } }),
      this.prisma.evaluation.findMany({ where, select: { id: true, title: true } }),
    ]);
    return Object.fromEntries([
      ...[...pupils, ...accounts].map((person) => [person.id, fullName(person)]),
      ...[...classes, ...subjects, ...terms, ...suppliers].map(({ id, name }) => [id, name]),
      ...tests.map(({ id, title }) => [id, title]),
    ]);
  }
}

function schoolOf({ tenantId }: AuthenticatedUser): string {
  if (!tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
  return tenantId;
}

const fullName = ({ firstName, lastName }: { firstName: string; lastName: string }): string =>
  `${firstName} ${lastName}`.trim();

function toActivity(
  trace: Trace,
  { tenantId, isDemo }: { tenantId: string; isDemo: boolean },
): SchoolActivityDto {
  const { id, action, resource, ip, createdAt, user } = trace;
  // Somebody of Klasso acts for the platform, not as a person of the school.
  const actor = user?.tenantId === tenantId ? user : null;
  // The visitors of a demo school share its accounts: none may learn where the others come from.
  const showsAddress = !isDemo && actor !== null && actor.role !== UserRole.PARENT;
  return {
    id,
    action,
    resource,
    actor: actor && { id: actor.id, name: fullName(actor), role: actor.role },
    ip: showsAddress ? ip : null,
    ...detailsForSchool(trace),
    createdAt: createdAt.toISOString(),
  };
}
