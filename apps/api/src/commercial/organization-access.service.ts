import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole, type Prisma, type Tenant } from '@prisma/client';

import { PrismaService } from '../common/prisma/prisma.service';

/** The trace that says who registered a school, and so whose school it is. */
export const ORGANIZATION_CREATED = 'commercial.organization.created';

/** Whoever uses the sales back-office: an agent, or the platform. */
export interface SalesActor {
  id: string;
  role: UserRole;
}

/** Which schools somebody follows: all of them for the platform, their own for an agent. */
@Injectable()
export class OrganizationAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * An agent follows the schools they registered. The contract tells, but it may come
   * later: until then only the trace of the registration does. It belongs to no school,
   * and has to stay so: an agent can read no other trace.
   */
  async visibleTo({ id, role }: SalesActor): Promise<Prisma.TenantWhereInput> {
    if (role === UserRole.SUPER_ADMIN) return { deletedAt: null };
    const registrations = await this.prisma.auditLog.findMany({
      where: { action: ORGANIZATION_CREATED, userId: id, tenantId: null },
      select: { metadata: true },
    });
    const registered = registrations.flatMap(({ metadata }) => {
      const tenantId = (metadata as { tenantId?: unknown } | null)?.tenantId;
      return typeof tenantId === 'string' ? tenantId : [];
    });
    return {
      deletedAt: null,
      OR: [{ contracts: { some: { createdById: id } } }, { id: { in: registered } }],
    };
  }

  async findOrThrow(id: string, actor: SalesActor): Promise<Tenant> {
    const school = await this.prisma.tenant.findFirst({ where: { id, deletedAt: null } });
    if (!school) {
      throw new NotFoundException({
        code: 'ORGANIZATION_NOT_FOUND',
        message: "Cet établissement n'existe pas ou n'existe plus.",
      });
    }
    const own = await this.prisma.tenant.count({
      where: { AND: [{ id }, await this.visibleTo(actor)] },
    });
    if (own === 0) {
      throw new ForbiddenException({
        code: 'ORGANIZATION_NOT_OWNED',
        message: "Cet établissement est suivi par quelqu'un d'autre.",
      });
    }
    return school;
  }
}
