import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { TenantStatus, TenantType, UserRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { InviteTokensService } from '../admin/invite-tokens.service';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { PasswordLinksService } from './core/password-links.service';
import type { RegisterDto } from './dto/register.dto';
import { InviteRegistrationService } from './invite-registration.service';

const OPEN_INVITE = {
  id: 'inv-1',
  tenantId: null as string | null,
  invitedEmail: null as string | null,
  intendedRole: UserRole.SCHOOL_ADMIN as UserRole,
};

/** Joining a school that exists is covered by school-invitations.e2e. */
describe('InviteRegistrationService, for a new school', () => {
  let service: InviteRegistrationService;
  const inviteTokens = { validate: vi.fn(), consume: vi.fn() };
  const tx = {
    tenant: { create: vi.fn() },
    user: { create: vi.fn() },
    auditLog: { create: vi.fn() },
  };
  const prisma = { tenant: { findUnique: vi.fn() }, $transaction: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    inviteTokens.validate.mockResolvedValue(OPEN_INVITE);
    prisma.tenant.findUnique.mockResolvedValue(null);
    prisma.$transaction.mockImplementation((work: (db: typeof tx) => unknown) => work(tx));
    tx.tenant.create.mockImplementation(({ data }) => data);
    tx.user.create.mockImplementation(({ data }) => data);

    const moduleRef = await Test.createTestingModule({
      providers: [
        InviteRegistrationService,
        AuditTrailService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: { get: () => 4 } },
        { provide: InviteTokensService, useValue: inviteTokens },
        { provide: PasswordLinksService, useValue: { endAll: vi.fn() } },
      ],
    }).compile();
    service = moduleRef.get(InviteRegistrationService);
  });

  const DTO: RegisterDto = {
    inviteToken: 'a-valid-token-string-at-least-20-chars',
    tenant: { name: ' Nouvelle école ', slug: 'nouvelle', type: TenantType.PRIMARY_SCHOOL },
    admin: {
      email: ' Founder@New.School ',
      firstName: ' Found ',
      lastName: 'Er',
      password: randomUUID(),
    },
  };

  it('creates the school and its director, and uses the invitation up with them', async () => {
    const { user, tenant } = await service.register(DTO, { ip: '127.0.0.1' });

    expect(inviteTokens.validate).toHaveBeenCalledWith(DTO.inviteToken, 'founder@new.school');
    expect(tenant).toMatchObject({
      name: 'Nouvelle école',
      slug: 'nouvelle',
      status: TenantStatus.PENDING_ONBOARDING,
    });
    expect(user).toMatchObject({
      tenantId: tenant.id,
      email: 'founder@new.school',
      firstName: 'Found',
      role: UserRole.SCHOOL_ADMIN,
    });
    expect(inviteTokens.consume).toHaveBeenCalledWith(tx, 'inv-1', user.id);
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'auth.register',
        userId: user.id,
        tenantId: tenant.id,
        metadata: { inviteTokenId: 'inv-1' },
      }),
    });
  });

  it('vouches for an address only when the invitation was sent to it', async () => {
    const typed = await service.register(DTO, {});
    expect(typed.isAddressUnverified).toBe(true);
    expect(typed.user.emailVerifiedAt).toBeNull();

    inviteTokens.validate.mockResolvedValue({ ...OPEN_INVITE, invitedEmail: 'founder@new.school' });
    const invited = await service.register(DTO, {});
    expect(invited.isAddressUnverified).toBe(false);
    expect(invited.user.emailVerifiedAt).toBeInstanceOf(Date);
  });

  it.each([
    ['TENANT_DETAILS_REQUIRED', { ...DTO, tenant: undefined }],
    ['SLUG_RESERVED', { ...DTO, tenant: { ...DTO.tenant!, slug: 'www' } }],
    ['TENANT_SLUG_TAKEN', DTO],
  ])('refuses with %s, and uses nothing up', async (code, dto) => {
    if (code === 'TENANT_SLUG_TAKEN') prisma.tenant.findUnique.mockResolvedValue({ id: 't1' });

    await expect(service.register(dto, {})).rejects.toMatchObject({ response: { code } });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an invitation for a role that never registers', async () => {
    inviteTokens.validate.mockResolvedValue({ ...OPEN_INVITE, intendedRole: UserRole.TEACHER });

    await expect(service.register(DTO, {})).rejects.toMatchObject({
      response: { code: 'INVITE_ROLE_NOT_SUPPORTED_FOR_REGISTER' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
