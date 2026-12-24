import { Injectable } from '@nestjs/common';

import { DEMO_TENANT_SLUG_PREFIX } from '../../admin/constants/demo-tenants';
import { PrismaService } from '../prisma/prisma.service';

/** Not for ever: a demo school becomes a customer when its address changes. */
const REMEMBER_MS = 60_000;

/** Why the e-mail, SMS and push services did not send something. */
export const DEMO_SCHOOL_SKIP = {
  success: false,
  skipped: true,
  error: 'DEMO_SCHOOL',
} as const;

interface Answer {
  isDemo: Promise<boolean>;
  until: number;
}

/**
 * Tells the public demo schools from real ones.
 *
 * Anybody can sign in to a demo school with one click, as its director. So
 * nothing done there may reach a mailbox or a phone: otherwise a visitor could
 * write to anybody in Klasso's name. The e-mail, SMS and push services, which
 * everything that leaves goes through, all ask here before sending.
 */
@Injectable()
export class DemoSchoolsService {
  private readonly answers = new Map<string, Answer>();

  constructor(private readonly prisma: PrismaService) {}

  /** @param tenantId `null` stands for Klasso itself, which is no demo. */
  async isDemo(tenantId: string | null): Promise<boolean> {
    if (tenantId === null) return false;

    const known = this.answers.get(tenantId);
    if (known && known.until > Date.now()) return known.isDemo;

    const isDemo = this.lookUp(tenantId);
    this.answers.set(tenantId, { isDemo, until: Date.now() + REMEMBER_MS });
    isDemo.catch(() => this.answers.delete(tenantId));
    return isDemo;
  }

  /**
   * Under which name a school gets its share of something scarce. All the demo
   * schools are one: anybody can sign in to each of them.
   */
  async countedAs(tenantId: string): Promise<string> {
    return (await this.isDemo(tenantId)) ? DEMO_TENANT_SLUG_PREFIX : tenantId;
  }

  private async lookUp(tenantId: string): Promise<boolean> {
    const school = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { slug: true },
    });
    return school?.slug.startsWith(DEMO_TENANT_SLUG_PREFIX) ?? false;
  }
}
