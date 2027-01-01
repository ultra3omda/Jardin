import type { TenantBrand } from '@ecole-saas/shared';
import { Injectable } from '@nestjs/common';
import { UserRole, type Tenant } from '@prisma/client';

import { OPEN_ACCOUNT } from '../common/people/open-account';
import { PrismaService } from '../common/prisma/prisma.service';
import { DEMO_TENANT_SLUG_PREFIX } from './constants/demo-tenants';
import { DomainProvisioningService } from './domain-provisioning.service';
import type { TenantSummaryDto } from './dto/tenant-response.dto';
import { hasJoined, tenantNotFound } from './school-direction';
import { SchoolInvitationsService } from './school-invitations.service';

/** What the platform shows of the schools: their size, and whether somebody directs them. */
@Injectable()
export class TenantSummariesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invitations: SchoolInvitationsService,
    private readonly domains: DomainProvisioningService,
  ) {}

  async list(): Promise<TenantSummaryDto[]> {
    // Seeded demo schools (slug `demo-*`) stay in the DB for the public demo
    // login but must never appear in the super-admin establishments list.
    const schools = await this.prisma.tenant.findMany({
      where: { deletedAt: null, slug: { not: { startsWith: DEMO_TENANT_SLUG_PREFIX } } },
      orderBy: { createdAt: 'desc' },
    });
    return this.summarize(schools);
  }

  async getById(id: string): Promise<TenantSummaryDto> {
    const school = await this.prisma.tenant.findFirst({ where: { id, deletedAt: null } });
    const [summary] = school ? await this.summarize([school]) : [];
    if (!summary) throw tenantNotFound();
    return summary;
  }

  private async summarize(schools: Tenant[]): Promise<TenantSummaryDto[]> {
    const open = { tenantId: { in: schools.map(({ id }) => id) }, ...OPEN_ACCOUNT };
    const [counts, directors] = await Promise.all([
      this.prisma.user.groupBy({ by: ['tenantId'], where: open, _count: { _all: true } }),
      this.prisma.user.findMany({
        where: { ...open, role: UserRole.SCHOOL_ADMIN },
        orderBy: { createdAt: 'asc' },
        select: { tenantId: true, email: true, emailVerifiedAt: true, lastLoginAt: true },
      }),
    ]);
    const usersOf = new Map(counts.map(({ tenantId, _count }) => [tenantId, _count._all]));
    const directorsOf = (id: string) => directors.filter(({ tenantId }) => tenantId === id);
    const states = await this.invitations.statesOf(
      schools.map(({ id }) => ({ id, directorEmail: directorsOf(id)[0]?.email })),
    );

    return schools.map((school) => {
      const directing = directorsOf(school.id);
      const invitation = states.get(school.id);
      return {
        id: school.id,
        name: school.name,
        slug: school.slug,
        type: school.type,
        locale: school.locale,
        brand: school.brand as TenantBrand | null,
        createdAt: school.createdAt.toISOString(),
        usersCount: usersOf.get(school.id) ?? 0,
        adminOnboarded: directing.some(hasJoined),
        inviteStatus: invitation?.status ?? null,
        invitedEmail: invitation?.email ?? directing[0]?.email ?? null,
        isDomainAutomated: this.domains.isEnabled(),
        domainStatus: school.domainStatus,
        customDomain: school.customDomain,
      };
    });
  }
}
