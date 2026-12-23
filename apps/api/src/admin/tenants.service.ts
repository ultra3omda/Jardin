import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import { DomainStatus, Locale, Prisma, UserRole, type Tenant } from '@prisma/client';
import {
  DEFAULT_BRAND,
  DEFAULT_TIME_ZONE,
  RESERVED_SLUGS,
  type TenantBrand,
} from '@ecole-saas/shared';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';

import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { BulkAccountsService, type PersonToAdd } from '../users/accounts/bulk-accounts.service';
import { normalizeEmail } from '../users/accounts/new-account';
import { SCHOOL_ACCOUNT_ROLES } from '../users/accounts/school-account.roles';
import { DomainProvisioningService } from './domain-provisioning.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { CreateTenantResponseDto } from './dto/tenant-response.dto';
import { SeedPersonasDto, SeedPersonasResponseDto } from './dto/seed-personas.dto';
import { tenantNotFound } from './school-direction';
import { SchoolInvitationsService, type InviteIssuer } from './school-invitations.service';
import { TenantSummariesService } from './tenant-summaries.service';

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
  constructor(
    private readonly prisma: PrismaService,
    private readonly invitations: SchoolInvitationsService,
    private readonly summaries: TenantSummariesService,
    private readonly bulkAccounts: BulkAccountsService,
    private readonly auditTrail: AuditTrailService,
    private readonly config: ConfigService,
    private readonly domains: DomainProvisioningService,
    private readonly tenantContext: TenantContextService,
  ) {}

  /**
   * Prepares a school and the account of its director, who takes it over with the
   * invitation. The school, the invitation and their trace exist together or not at all.
   */
  async create(
    superAdminId: string,
    dto: CreateTenantDto,
    meta: RequestMeta = {},
  ): Promise<CreateTenantResponseDto> {
    const slug = dto.slug.toLowerCase().trim();
    const adminEmail = normalizeEmail(dto.adminEmail);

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

    // A school with an address of its own is announced once that address works.
    const hasOwnAddress = this.domains.isEnabled();
    const issuer: InviteIssuer = { id: superAdminId, meta };
    const passwordHash = await this.unusablePassword();

    const { tenant, invite } = await this.prisma.$transaction(async (tx) => {
      const school = await tx.tenant.create({ data: this.newSchool(slug, dto, hasOwnAddress) });
      await tx.user.create({
        data: {
          id: createId(),
          tenantId: school.id,
          email: adminEmail,
          passwordHash,
          firstName: dto.adminFirstName.trim(),
          lastName: dto.adminLastName.trim(),
          role: UserRole.SCHOOL_ADMIN,
          locale: school.locale,
        },
      });
      const link = hasOwnAddress
        ? null
        : await this.invitations.issue(tx, school, adminEmail, issuer);
      await this.trace(tx, 'admin.tenant.created', issuer, {
        tenantId: school.id,
        slug,
        adminEmail,
        inviteTokenId: link?.id ?? null,
      });
      return { tenant: school, invite: link };
    });

    if (!invite) {
      // Detached from the request: DNS + Vercel + SSL poll, then email on resolve.
      // runDetached drops rlsTx so provision() never runs on the committed request tx (P2028).
      this.tenantContext.runDetached(() => this.domains.provision(tenant.id, superAdminId));
    }
    const isAnnounced = invite !== null && dto.sendInviteEmail !== false;
    return {
      tenant: await this.summaries.getById(tenant.id),
      invite: invite && { id: invite.id, url: invite.url, expiresAt: invite.expiresAt },
      inviteEmailSent: isAnnounced && (await this.invitations.send(tenant, invite, superAdminId)),
      domainStatus: tenant.domainStatus,
    };
  }

  /** Creates the address of a school again, or for the first time. */
  async retryDomain(id: string, issuer: InviteIssuer): Promise<{ domainStatus: DomainStatus }> {
    if (!this.domains.isEnabled()) {
      throw new BadRequestException({
        code: 'DOMAIN_AUTOMATION_DISABLED',
        message: "La création automatique des adresses d'école n'est pas activée.",
      });
    }
    await this.findOrThrow(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.tenant.update({
        where: { id },
        data: { domainStatus: DomainStatus.PROVISIONING, domainError: null },
      });
      await this.trace(tx, 'admin.tenant.domain_retried', issuer, { tenantId: id });
    });
    this.tenantContext.runDetached(() => this.domains.provision(id, issuer.id));
    return { domainStatus: DomainStatus.PROVISIONING };
  }

  /**
   * Opens the first accounts of a school, besides its director. Each person receives
   * a link to choose a password; addresses already known to the school are left alone.
   */
  async seedPersonas(
    superAdminId: string,
    tenantId: string,
    dto: SeedPersonasDto,
    meta: RequestMeta = {},
  ): Promise<SeedPersonasResponseDto> {
    const { id } = await this.findOrThrow(tenantId);
    const people = dto.personas.map((person, row) => ({ ...person, row }));

    const created: SeedPersonasResponseDto['created'] = [];
    const skipped: string[] = [];
    for (const role of SCHOOL_ACCOUNT_ROLES) {
      const sameRole: PersonToAdd[] = people.filter((person) => person.role === role);
      const result = await this.bulkAccounts.create(id, role, sameRole);
      created.push(...result.accounts.map(({ email }) => ({ email, role })));
      skipped.push(...result.skipped.map(({ email }) => email));
    }

    const counts = { created: created.length, skipped: skipped.length };
    const issuer: InviteIssuer = { id: superAdminId, meta };
    await this.trace(this.prisma, 'admin.tenant.personas_seeded', issuer, {
      tenantId: id,
      ...counts,
    });
    return { created, skipped };
  }

  // ===== Private =====

  private async findOrThrow(id: string): Promise<Tenant> {
    const tenant = await this.prisma.tenant.findFirst({ where: { id, deletedAt: null } });
    if (!tenant) throw tenantNotFound();
    return tenant;
  }

  private newSchool(
    slug: string,
    dto: CreateTenantDto,
    hasOwnAddress: boolean,
  ): Prisma.TenantCreateInput {
    const baseDomain = this.config.get<string>('domainAutomation.baseDomain', 'klasso.tn');
    return {
      id: createId(),
      name: dto.name.trim(),
      slug,
      type: dto.type,
      locale: dto.locale ?? Locale.fr,
      timezone: DEFAULT_TIME_ZONE,
      brand: (buildBrandFromDto(dto) ?? undefined) as unknown as Prisma.InputJsonValue | undefined,
      ...(hasOwnAddress && {
        domainStatus: DomainStatus.PROVISIONING,
        customDomain: `${slug}.${baseDomain}`,
      }),
    };
  }

  /** Nobody knows it: the director chooses theirs when they answer the invitation. */
  private unusablePassword(): Promise<string> {
    return bcrypt.hash(
      randomBytes(PLACEHOLDER_PASSWORD_BYTES).toString('hex'),
      this.config.get<number>('bcryptRounds', 12),
    );
  }

  /** The platform acts for no school in particular: the one concerned is in the details. */
  private trace(
    tx: Pick<Prisma.TransactionClient, 'auditLog'>,
    action: string,
    { id, meta }: InviteIssuer,
    metadata: Prisma.InputJsonObject,
  ): Promise<void> {
    return this.auditTrail.record(
      { action, resource: 'tenant', metadata },
      { id, tenantId: null },
      meta,
      tx,
    );
  }
}
