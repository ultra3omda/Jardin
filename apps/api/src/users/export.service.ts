import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { DemoSchoolsService } from '../common/demo/demo-schools.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { readOwnEmployment } from '../hr/own-employment';
import { readConnections } from './export/connections';
import { readCorrespondence } from './export/correspondence';
import { readFamily } from './export/family';
import { ABOUT, type Section } from './export/what-it-holds';

const ACCOUNT = {
  id: true,
  tenantId: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  locale: true,
  createdAt: true,
  updatedAt: true,
  lastLoginAt: true,
  emailVerifiedAt: true,
  passwordChangedAt: true,
  /** Given by the software the school came from. */
  externalRef: true,
  pushEnabled: true,
  emailNotificationsEnabled: true,
  tenant: { select: { name: true, slug: true, type: true, locale: true, timezone: true } },
} as const satisfies Prisma.UserSelect;

const NO_SCHOOL = {
  children: [],
  appointments: [],
  invoices: [],
  employeeFile: [],
  contracts: [],
  leave: [],
  payslips: [],
  messagesSent: [],
  notifications: [],
};

export type OwnData = { generatedAt: string; about: readonly string[] } & Record<Section, unknown>;

/** Everything Klasso keeps about one person, for that person: the right of access. */
@Injectable()
export class ExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly demoSchools: DemoSchoolsService,
    private readonly audit: AuditTrailService,
  ) {}

  /** The file is made for this answer and kept nowhere: there is no copy to protect. */
  async exportForUser(userId: string, meta: RequestMeta): Promise<OwnData> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: ACCOUNT,
    });
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND' });
    await this.refuseSharedAccount(user.tenantId);

    const { tenant: school, pushEnabled, emailNotificationsEnabled, tenantId, ...account } = user;
    const [connections, schoolLife] = await Promise.all([
      readConnections(this.prisma, userId),
      tenantId ? this.readSchoolLife({ id: userId, tenantId }) : NO_SCHOOL,
    ]);
    const lists = { ...schoolLife, ...connections };

    const counts = Object.entries(lists).map(([section, rows]) => [section, rows.length]);
    await this.audit.record(
      {
        action: 'users.export_generated',
        resource: 'user',
        // Under one name: how much left matters after a leak, not in the journal of a school.
        metadata: { contents: Object.fromEntries(counts) },
      },
      { id: userId, tenantId },
      meta,
    );
    return {
      generatedAt: new Date().toISOString(),
      about: ABOUT,
      account: { ...account, preferences: { pushEnabled, emailNotificationsEnabled } },
      school,
      ...lists,
    };
  }

  private async readSchoolLife(member: { id: string; tenantId: string }) {
    const [family, employment, correspondence] = await Promise.all([
      readFamily(this.prisma, member),
      readOwnEmployment(this.prisma, member),
      readCorrespondence(this.prisma, member),
    ]);
    return { ...family, ...employment, ...correspondence };
  }

  /**
   * The visitors of a demo school share its accounts: the file would tell each of them where
   * all the others connected from.
   */
  private async refuseSharedAccount(tenantId: string | null): Promise<void> {
    if (!(await this.demoSchools.isDemo(tenantId))) return;
    throw new ForbiddenException({
      code: 'DEMO_ACCOUNT_SHARED',
      message:
        'Ce compte de démonstration est partagé entre les visiteurs : l’export de ses données n’est pas disponible.',
    });
  }
}
