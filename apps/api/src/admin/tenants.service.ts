import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import { Locale, Prisma, UserRole } from '@prisma/client';
import {
  DEFAULT_BRAND,
  DEFAULT_TIME_ZONE,
  RESERVED_SLUGS,
  type TenantBrand,
} from '@ecole-saas/shared';
import * as bcrypt from 'bcrypt';
import { webcrypto } from 'node:crypto';

import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { DEMO_TENANT_SLUG_PREFIX } from './constants/demo-tenants';
import { ResendService } from '../common/email/resend.service';
import { InviteEmail } from '../common/email/templates/invite';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { InviteTokensService } from './invite-tokens.service';
import { DomainProvisioningService } from './domain-provisioning.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import {
  CreateTenantResponseDto,
  InviteSummaryDto,
  TenantSummaryDto,
} from './dto/tenant-response.dto';
import { SeedPersonasDto, SeedPersonasResponseDto } from './dto/seed-personas.dto';

const INVITE_EXPIRES_IN_DAYS = 14;
const PLACEHOLDER_PASSWORD_BYTES = 32;

/** Builds a TenantBrand from the optional brand fields of CreateTenantDto. */
function buildBrandFromDto(dto: CreateTenantDto): TenantBrand | null {
  const overrides: Partial<TenantBrand> = {};
  if (dto.primaryColor) overrides.primaryColor = dto.primaryColor;
  if (dto.primaryHover) overrides.primaryHover = dto.primaryHover;
  if (dto.secondaryColor) overrides.secondaryColor = dto.secondaryColor;
  if (dto.emailHeaderColor) overrides.emailHeaderColor = dto.emailHeaderColor;
  if (dto.logoUrl) overrides.logoUrl = dto.logoUrl;
  return Object.keys(overrides).length > 0 ? { ...DEFAULT_BRAND, ...overrides } : null;
}

@Injectable()
export class TenantsService {
  private readonly logger = new Logger(TenantsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inviteTokens: InviteTokensService,
    private readonly resend: ResendService,
    private readonly config: ConfigService,
    private readonly domains: DomainProvisioningService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(
    superAdminId: string,
    dto: CreateTenantDto,
    meta: RequestMeta = {},
  ): Promise<CreateTenantResponseDto> {
    const slug = dto.slug.toLowerCase().trim();
    const adminEmail = dto.adminEmail.trim().toLowerCase();

    if (RESERVED_SLUGS.has(slug)) {
      throw new BadRequestException({
        code: 'SLUG_RESERVED',
        message: `Le slug "${slug}" est réservé.`,
      });
    }

    const existing = await this.prisma.tenant.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictException({
        code: 'SLUG_TAKEN',
        message: `Le slug "${slug}" est déjà utilisé.`,
      });
    }

    const brand = buildBrandFromDto(dto);

    const randomBytes = webcrypto.getRandomValues(new Uint8Array(PLACEHOLDER_PASSWORD_BYTES));
    const placeholderPassword = await bcrypt.hash(
      Buffer.from(randomBytes).toString('hex'),
      this.config.get<number>('bcryptRounds', 12),
    );

    const { tenant } = await this.prisma.$transaction(async (tx) => {
      const newTenant = await tx.tenant.create({
        data: {
          id: createId(),
          name: dto.name.trim(),
          slug,
          type: dto.type,
          locale: dto.locale ?? Locale.fr,
          timezone: DEFAULT_TIME_ZONE,
          brand: (brand ?? undefined) as unknown as Prisma.InputJsonValue | undefined,
        },
      });
      await tx.user.create({
        data: {
          id: createId(),
          tenantId: newTenant.id,
          email: adminEmail,
          passwordHash: placeholderPassword,
          firstName: dto.adminFirstName.trim(),
          lastName: dto.adminLastName.trim(),
          role: UserRole.SCHOOL_ADMIN,
          locale: dto.locale ?? Locale.fr,
        },
      });
      return { tenant: newTenant };
    });

    if (this.domains.isEnabled()) {
      await this.prisma.tenant.update({
        where: { id: tenant.id },
        data: {
          domainStatus: 'PROVISIONING',
          customDomain: `${slug}.${this.config.get<string>('domainAutomation.baseDomain', 'klasso.tn')}`,
        },
      });
      await this.writeTenantCreatedAudit(superAdminId, tenant.id, slug, adminEmail, null, meta);
      // Detached from the request: DNS + Vercel + SSL poll, then email on resolve.
      // runDetached drops rlsTx so provision() never runs on the committed request tx (P2028).
      const provisionTenantId = tenant.id;
      this.tenantContext.runDetached(() => this.domains.provision(provisionTenantId, superAdminId));
      return {
        tenant: await this.buildSummary(tenant.id),
        invite: null,
        inviteEmailSent: false,
        domainStatus: 'PROVISIONING',
      };
    }

    // Automation OFF — unchanged legacy flow (immediate path-based invite).
    const invite = await this.inviteTokens.create(
      superAdminId,
      { invitedEmail: adminEmail, intendedRole: UserRole.SCHOOL_ADMIN, expiresInDays: INVITE_EXPIRES_IN_DAYS },
      meta,
    );
    await this.writeTenantCreatedAudit(superAdminId, tenant.id, slug, adminEmail, invite.id, meta);
    let inviteEmailSent = false;
    if (dto.sendInviteEmail !== false) {
      inviteEmailSent = await this.sendCreateInviteEmail(superAdminId, adminEmail, tenant, brand, invite.url);
    }
    return {
      tenant: await this.buildSummary(tenant.id),
      invite: { id: invite.id, url: invite.url, expiresAt: invite.expiresAt } satisfies InviteSummaryDto,
      inviteEmailSent,
      domainStatus: 'NONE',
    };
  }

  async retryDomain(id: string, superAdminId: string): Promise<{ domainStatus: string }> {
    const tenant = await this.prisma.tenant.findFirst({ where: { id, deletedAt: null } });
    if (!tenant) throw new NotFoundException({ code: 'TENANT_NOT_FOUND' });
    await this.prisma.tenant.update({
      where: { id },
      data: { domainStatus: 'PROVISIONING', domainError: null },
    });
    this.tenantContext.runDetached(() => this.domains.provision(id, superAdminId));
    return { domainStatus: 'PROVISIONING' };
  }

  private async writeTenantCreatedAudit(
    superAdminId: string,
    tenantId: string,
    slug: string,
    adminEmail: string,
    inviteTokenId: string | null,
    meta: RequestMeta,
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          id: createId(),
          action: 'admin.tenant.created',
          resource: 'tenant',
          tenantId: null,
          userId: superAdminId,
          metadata: { tenantId, slug, adminEmail, inviteTokenId },
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      });
    } catch (err) {
      this.logger.error(`audit admin.tenant.created failed: ${String(err)}`);
    }
  }

  private async sendCreateInviteEmail(
    superAdminId: string,
    adminEmail: string,
    tenant: { id: string; name: string },
    brand: TenantBrand | null,
    inviteUrl: string,
  ): Promise<boolean> {
    const superAdmin = await this.prisma.user.findUnique({
      where: { id: superAdminId },
      select: { firstName: true, lastName: true },
    });
    const inviterName = superAdmin
      ? `${superAdmin.firstName} ${superAdmin.lastName}`.trim()
      : 'Klasso';
    const result = await this.resend.send({
      tenantId: null,
      kind: 'school-invite',
      to: adminEmail,
      subject: `Bienvenue sur Klasso — administrer ${tenant.name}`,
      template: InviteEmail({
        inviterName,
        registerUrl: inviteUrl,
        expiresInDays: INVITE_EXPIRES_IN_DAYS,
        brand: brand ?? DEFAULT_BRAND,
        tenantName: tenant.name,
      }),
    });
    return result.success;
  }

  /**
   * Seeds initial persona accounts (TEACHER/PARENT/STAFF) for an existing tenant.
   * Each persona is pre-created as a User (placeholder password) + an invite token,
   * mirroring the SCHOOL_ADMIN onboarding. Emails already present are skipped.
   */
  async seedPersonas(
    superAdminId: string,
    tenantId: string,
    dto: SeedPersonasDto,
    meta: RequestMeta = {},
  ): Promise<SeedPersonasResponseDto> {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId, deletedAt: null },
    });
    if (!tenant) throw new NotFoundException({ code: 'TENANT_NOT_FOUND' });

    const created: SeedPersonasResponseDto['created'] = [];
    const skipped: string[] = [];
    const rounds = this.config.get<number>('bcryptRounds', 12);

    for (const p of dto.personas) {
      const email = p.email.trim().toLowerCase();
      const exists = await this.prisma.user.findFirst({ where: { tenantId, email } });
      if (exists) {
        skipped.push(email);
        continue;
      }
      const randomBytes = webcrypto.getRandomValues(new Uint8Array(PLACEHOLDER_PASSWORD_BYTES));
      const passwordHash = await bcrypt.hash(Buffer.from(randomBytes).toString('hex'), rounds);
      await this.prisma.user.create({
        data: {
          id: createId(),
          tenantId,
          email,
          passwordHash,
          firstName: p.firstName.trim(),
          lastName: p.lastName.trim(),
          role: p.role,
          locale: tenant.locale,
        },
      });
      const invite = await this.inviteTokens.create(
        superAdminId,
        { invitedEmail: email, intendedRole: p.role, expiresInDays: INVITE_EXPIRES_IN_DAYS },
        meta,
      );
      created.push({
        email,
        role: p.role,
        inviteUrl: invite.url,
        inviteExpiresAt: invite.expiresAt,
      });
    }

    try {
      await this.prisma.auditLog.create({
        data: {
          id: createId(),
          action: 'admin.tenant.personas_seeded',
          resource: 'tenant',
          tenantId: null,
          userId: superAdminId,
          metadata: { tenantId, created: created.length, skipped: skipped.length },
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      });
    } catch (err) {
      this.logger.error(`audit admin.tenant.personas_seeded failed: ${String(err)}`);
    }

    return { created, skipped };
  }

  async list(): Promise<TenantSummaryDto[]> {
    // Seeded demo schools (slug `demo-*`) stay in the DB for the public demo
    // login but must never appear in the super-admin establishments list.
    const rows = await this.prisma.tenant.findMany({
      where: { deletedAt: null, slug: { not: { startsWith: DEMO_TENANT_SLUG_PREFIX } } },
      orderBy: { createdAt: 'desc' },
    });
    return Promise.all(rows.map((t) => this.buildSummary(t.id)));
  }

  async getById(id: string): Promise<TenantSummaryDto> {
    const t = await this.prisma.tenant.findFirst({ where: { id, deletedAt: null } });
    if (!t) throw new NotFoundException({ code: 'TENANT_NOT_FOUND' });
    return this.buildSummary(id);
  }

  async resendInvite(
    tenantId: string,
    superAdminId: string,
    meta: RequestMeta = {},
  ): Promise<InviteSummaryDto> {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId, deletedAt: null },
      include: { users: { where: { role: UserRole.SCHOOL_ADMIN }, take: 1 } },
    });
    if (!tenant) throw new NotFoundException({ code: 'TENANT_NOT_FOUND' });
    const admin = tenant.users[0];
    if (!admin) {
      throw new BadRequestException({ code: 'TENANT_HAS_NO_ADMIN' });
    }
    if (admin.emailVerifiedAt || admin.lastLoginAt) {
      throw new BadRequestException({
        code: 'TENANT_ALREADY_ONBOARDED',
        message: `L'admin de ${tenant.slug} est déjà actif.`,
      });
    }

    const invite = await this.inviteTokens.create(
      superAdminId,
      {
        invitedEmail: admin.email,
        intendedRole: UserRole.SCHOOL_ADMIN,
        expiresInDays: INVITE_EXPIRES_IN_DAYS,
      },
      meta,
    );

    const superAdmin = await this.prisma.user.findUnique({
      where: { id: superAdminId },
      select: { firstName: true, lastName: true },
    });
    const inviterName = superAdmin
      ? `${superAdmin.firstName} ${superAdmin.lastName}`.trim()
      : 'Klasso';

    const brand = (tenant.brand as TenantBrand | null) ?? DEFAULT_BRAND;
    await this.resend.send({
      tenantId: null,
      kind: 'school-invite-reminder',
      to: admin.email,
      subject: `Klasso — relance d'invitation pour ${tenant.name}`,
      template: InviteEmail({
        inviterName,
        registerUrl: invite.url,
        expiresInDays: INVITE_EXPIRES_IN_DAYS,
        brand,
        tenantName: tenant.name,
      }),
    });

    return { id: invite.id, url: invite.url, expiresAt: invite.expiresAt };
  }

  private async buildSummary(tenantId: string): Promise<TenantSummaryDto> {
    const t = await this.prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    const usersCount = await this.prisma.user.count({
      where: { tenantId, deletedAt: null },
    });
    const admin = await this.prisma.user.findFirst({
      where: { tenantId, role: UserRole.SCHOOL_ADMIN, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    const adminOnboarded = !!(admin?.emailVerifiedAt || admin?.lastLoginAt);
    const inviteStatus = await this.derivedInviteStatus(admin?.email);

    return {
      id: t.id,
      name: t.name,
      slug: t.slug,
      type: t.type,
      locale: t.locale,
      brand: t.brand as TenantBrand | null,
      createdAt: t.createdAt.toISOString(),
      usersCount,
      adminOnboarded,
      inviteStatus,
      domainStatus: t.domainStatus,
      customDomain: t.customDomain ?? null,
    };
  }

  private async derivedInviteStatus(
    email?: string,
  ): Promise<'pending' | 'consumed' | 'expired' | null> {
    if (!email) return null;
    const latest = await this.prisma.inviteToken.findFirst({
      where: { invitedEmail: email },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest) return null;
    if (latest.consumedAt) return 'consumed';
    if (latest.expiresAt.getTime() < Date.now()) return 'expired';
    return 'pending';
  }
}
