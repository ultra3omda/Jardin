import { DEFAULT_TIME_ZONE, dayRangeIn } from '@ecole-saas/shared';
import { Injectable, Logger } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma, Tenant } from '@prisma/client';

import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { PrismaService } from '../common/prisma/prisma.service';
import { withText } from '../common/prisma/same-text';
import { detailsForPlatform } from './activity/trace-details';
import { DEMO_TENANT_SLUG_PREFIX } from './constants/demo-tenants';
import type { AuditEntryDto, AuditListDto, AuditQueryDto } from './dto/audit.dto';

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const VIEWED = 'admin.audit.viewed';
/** Reading several pages or trying several filters in a row is one consultation. */
const SAME_VIEW_MS = 10 * 60_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const WITH_NAMES = {
  user: { select: { email: true } },
  tenant: { select: { slug: true, name: true } },
} satisfies Prisma.AuditLogInclude;

type Trace = Prisma.AuditLogGetPayload<{ include: typeof WITH_NAMES }>;
type School = Pick<Tenant, 'slug' | 'name'>;

/** Everything that was done on the platform and in every school, for the super-admin. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async list(viewerId: string, query: AuditQueryDto, meta: RequestMeta): Promise<AuditListDto> {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
    const where = whatIsAsked(query);
    const [traces, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: WITH_NAMES,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    const schools = await this.schoolsNamedIn(traces);
    if (page === 1) await this.recordView(viewerId, meta);
    return { items: traces.map((trace) => toEntry(trace, schools)), total, page, pageSize };
  }

  /** What the platform and the agents do belongs to no school: its details say which one it was. */
  private async schoolsNamedIn(traces: Trace[]): Promise<Map<string, School>> {
    const ids = traces.flatMap((trace) => (trace.tenantId ? [] : (schoolNamedIn(trace) ?? [])));
    if (ids.length === 0) return new Map();
    const schools = await this.prisma.tenant.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, slug: true, name: true },
    });
    return new Map(schools.map(({ id, ...school }) => [id, school]));
  }

  /** Never throws: whoever reads does not have to wait for this line. */
  private async recordView(viewerId: string, meta: RequestMeta): Promise<void> {
    try {
      const last = await this.prisma.auditLog.findFirst({
        where: {
          userId: viewerId,
          action: VIEWED,
          createdAt: { gt: new Date(Date.now() - SAME_VIEW_MS) },
        },
        select: { id: true },
      });
      if (last) return;
      await this.prisma.auditLog.create({
        data: {
          id: createId(),
          action: VIEWED,
          resource: 'audit',
          tenantId: null,
          userId: viewerId,
          metadata: {},
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      });
    } catch (err) {
      this.logger.error(`audit ${VIEWED} failed: ${String(err)}`);
    }
  }
}

function whatIsAsked(query: AuditQueryDto): Prisma.AuditLogWhereInput {
  const { action, resource, tenantId, userId, actor, from, to, includeDemo } = query;
  return {
    resource,
    userId,
    createdAt: { ...(from && { gte: startOf(from) }), ...(to && endOf(to)) },
    ...(actor && { user: isCalled(actor) }),
    AND: [
      action ? { action: withText(action) } : {},
      action?.toLowerCase().includes('audit') ? {} : { NOT: { action: VIEWED } },
      tenantId ? aboutSchool(tenantId) : includeDemo === 'true' ? {} : NOT_A_DEMO,
    ],
  };
}

const aboutSchool = (tenantId: string): Prisma.AuditLogWhereInput => ({
  OR: [{ tenantId }, { tenantId: null, metadata: { path: ['tenantId'], equals: tenantId } }],
});

const NOT_A_DEMO: Prisma.AuditLogWhereInput = {
  OR: [{ tenantId: null }, { tenant: { NOT: { slug: { startsWith: DEMO_TENANT_SLUG_PREFIX } } } }],
};

/** Each word is somewhere in the name or in the address. */
const isCalled = (text: string): Prisma.UserWhereInput => ({
  AND: text
    .trim()
    .split(/\s+/)
    .map(withText)
    .map((holds) => ({ OR: [{ email: holds }, { firstName: holds }, { lastName: holds }] })),
});

/** A day is the whole of it, in Tunis where Klasso works. An instant is taken as it is. */
const startOf = (text: string): Date =>
  DAY.test(text) ? dayRangeIn(DEFAULT_TIME_ZONE, text).start : new Date(text);

const endOf = (text: string): Prisma.DateTimeFilter =>
  DAY.test(text) ? { lt: dayRangeIn(DEFAULT_TIME_ZONE, text).end } : { lte: new Date(text) };

function schoolNamedIn({ metadata }: Trace): string | null {
  const isRecord = metadata !== null && typeof metadata === 'object' && !Array.isArray(metadata);
  return isRecord && typeof metadata.tenantId === 'string' ? metadata.tenantId : null;
}

function toEntry(trace: Trace, schools: Map<string, School>): AuditEntryDto {
  const { id, action, resource, userId, user, ip, metadata, createdAt } = trace;
  const tenantId = trace.tenantId ?? schoolNamedIn(trace);
  const school = trace.tenant ?? schools.get(tenantId ?? '');
  const { details, listLengths } = detailsForPlatform({ resource, metadata });
  return {
    id,
    action,
    resource,
    tenantId,
    tenantSlug: school?.slug ?? null,
    tenantName: school?.name ?? null,
    isDemo: school?.slug.startsWith(DEMO_TENANT_SLUG_PREFIX) ?? false,
    userId,
    userEmail: user?.email ?? null,
    ip,
    metadata: details,
    listLengths,
    createdAt: createdAt.toISOString(),
  };
}
