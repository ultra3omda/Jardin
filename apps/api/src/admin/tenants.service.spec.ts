/* eslint-disable @typescript-eslint/no-explicit-any */
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { Locale, TenantType, UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { BulkAccountsService } from '../users/accounts/bulk-accounts.service';
import { DomainProvisioningService } from './domain-provisioning.service';
import { SchoolInvitationsService } from './school-invitations.service';
import { TenantSummariesService } from './tenant-summaries.service';
import { TenantsService } from './tenants.service';

describe('TenantsService.create', () => {
  let service: TenantsService;
  let prisma: any;
  let invitations: any;
  let config: any;
  let tx: any;
  let domains: any;
  let tenantContext: any;

  beforeEach(async () => {
    prisma = {
      tenant: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn().mockResolvedValue({}),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 't1',
          name: 'Demo',
          slug: 'demo',
          type: TenantType.PRIMARY_SCHOOL,
          locale: Locale.fr,
          brand: null,
          createdAt: new Date('2026-05-25'),
          domainStatus: 'NONE',
          customDomain: null,
        }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({ firstName: 'Super', lastName: 'Admin' }),
        findFirst: vi
          .fn()
          .mockResolvedValue({ email: 'admin@demo.fr', emailVerifiedAt: null, lastLoginAt: null }),
        count: vi.fn().mockResolvedValue(1),
      },
      inviteToken: {
        findFirst: vi
          .fn()
          .mockResolvedValue({ consumedAt: null, expiresAt: new Date(Date.now() + 1e9) }),
      },
      $transaction: vi.fn(async (fn: any) => fn(tx)),
    };
    tx = {
      tenant: {
        create: vi.fn().mockResolvedValue({
          id: 't1',
          name: 'Demo',
          slug: 'demo',
          type: TenantType.PRIMARY_SCHOOL,
          locale: Locale.fr,
          brand: null,
          createdAt: new Date(),
          domainStatus: 'NONE',
        }),
      },
      user: { create: vi.fn().mockResolvedValue({ id: 'u1' }) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    invitations = {
      issue: vi.fn().mockResolvedValue({
        id: 'i1',
        token: 'tok-plain',
        url: 'https://web/register?token=tok-plain',
        invitedEmail: 'admin@demo.fr',
        intendedRole: UserRole.SCHOOL_ADMIN,
        expiresAt: '2026-06-08T00:00:00.000Z',
      }),
      send: vi.fn().mockResolvedValue(true),
    };
    config = { get: vi.fn().mockImplementation((_k: string, def: unknown) => def) };
    // Flag off by default → legacy path (invite minted, email sent).
    domains = { isEnabled: () => false, provision: vi.fn() };
    tenantContext = {
      runDetached: (work: () => Promise<unknown>) => {
        void Promise.resolve().then(work).catch(() => undefined);
      },
    };

    const mod = await Test.createTestingModule({
      providers: [
        TenantsService,
        AuditTrailService,
        { provide: PrismaService, useValue: prisma },
        { provide: SchoolInvitationsService, useValue: invitations },
        { provide: TenantSummariesService, useValue: { getById: vi.fn() } },
        { provide: BulkAccountsService, useValue: { create: vi.fn() } },
        { provide: ConfigService, useValue: config },
        { provide: DomainProvisioningService, useValue: domains },
        { provide: TenantContextService, useValue: tenantContext },
      ],
    }).compile();
    service = mod.get(TenantsService);
  });

  it.each([
    [{ primaryColor: '#7a30ff' }, { primaryColor: '#7a30ff' }],
    // An empty field of the form is not a choice.
    [{ primaryColor: '', logoUrl: undefined }, undefined],
  ])('keeps what was chosen of the look of a school, and nothing else (%j)', async (look, kept) => {
    await service.create('super-1', {
      name: 'Demo',
      slug: 'demo',
      type: TenantType.PRIMARY_SCHOOL,
      adminEmail: 'admin@demo.fr',
      adminFirstName: 'Jean',
      adminLastName: 'Dupont',
      ...look,
    } as any);

    expect(tx.tenant.create.mock.calls[0][0].data.brand).toEqual(kept);
  });

  it('creates tenant + user + invite atomically', async () => {
    const res = await service.create(
      'super-1',
      {
        name: 'Demo',
        slug: 'demo',
        type: TenantType.PRIMARY_SCHOOL,
        adminEmail: 'admin@demo.fr',
        adminFirstName: 'Jean',
        adminLastName: 'Dupont',
      } as any,
      { ip: '127.0.0.1', userAgent: 'test' },
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(invitations.issue).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ id: 't1' }),
      'admin@demo.fr',
      { id: 'super-1', meta: { ip: '127.0.0.1', userAgent: 'test' } },
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'admin.tenant.created',
        metadata: expect.objectContaining({ tenantId: 't1', inviteTokenId: 'i1' }),
      }),
    });
    expect(res.invite).not.toBeNull();
    expect(res.invite?.url).toContain('?token=tok-plain');
    expect(res.inviteEmailSent).toBe(true);
    expect(res.domainStatus).toBe('NONE');
  });

  it('rejects reserved slug', async () => {
    await expect(
      service.create(
        'super-1',
        {
          name: 'WWW',
          slug: 'www',
          type: TenantType.PRIMARY_SCHOOL,
          adminEmail: 'a@b.c',
          adminFirstName: 'A',
          adminLastName: 'B',
        } as any,
        {},
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects when slug already exists', async () => {
    prisma.tenant.findUnique.mockResolvedValueOnce({ id: 'existing' });
    await expect(
      service.create(
        'super-1',
        {
          name: 'Dup',
          slug: 'demo',
          type: TenantType.PRIMARY_SCHOOL,
          adminEmail: 'a@b.c',
          adminFirstName: 'A',
          adminLastName: 'B',
        } as any,
        {},
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('skips email when sendInviteEmail=false', async () => {
    const res = await service.create(
      'super-1',
      {
        name: 'Demo',
        slug: 'silent',
        type: TenantType.PRIMARY_SCHOOL,
        adminEmail: 'admin@silent.fr',
        adminFirstName: 'J',
        adminLastName: 'D',
        sendInviteEmail: false,
      } as any,
      {},
    );
    expect(invitations.send).not.toHaveBeenCalled();
    expect(res.inviteEmailSent).toBe(false);
  });

  it('returns inviteEmailSent=false on Resend failure', async () => {
    invitations.send.mockResolvedValueOnce(false);
    const res = await service.create(
      'super-1',
      {
        name: 'Demo',
        slug: 'fail',
        type: TenantType.PRIMARY_SCHOOL,
        adminEmail: 'admin@fail.fr',
        adminFirstName: 'J',
        adminLastName: 'D',
      } as any,
      {},
    );
    expect(res.inviteEmailSent).toBe(false);
  });
});

describe('TenantsService.retryDomain', () => {
  let service: TenantsService;
  let prisma: any;
  let domains: any;
  let tenantContext: any;

  beforeEach(async () => {
    prisma = {
      tenant: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue({
          id: 'existing-id',
          name: 'Demo',
          slug: 'demo',
          type: TenantType.PRIMARY_SCHOOL,
          locale: Locale.fr,
          brand: null,
          createdAt: new Date('2026-05-25'),
          domainStatus: 'FAILED',
          customDomain: 'demo.klasso.tn',
          deletedAt: null,
        }),
        update: vi.fn().mockResolvedValue({ domainStatus: 'PROVISIONING' }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 'existing-id',
          name: 'Demo',
          slug: 'demo',
          type: TenantType.PRIMARY_SCHOOL,
          locale: Locale.fr,
          brand: null,
          createdAt: new Date('2026-05-25'),
          domainStatus: 'PROVISIONING',
          customDomain: 'demo.klasso.tn',
        }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({ firstName: 'Super', lastName: 'Admin' }),
        findFirst: vi.fn().mockResolvedValue(null),
        count: vi.fn().mockResolvedValue(1),
      },
      inviteToken: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
      $transaction: vi.fn((fn: any) => fn(prisma)),
    };
    domains = { isEnabled: () => true, provision: vi.fn() };
    tenantContext = {
      runDetached: (work: () => Promise<unknown>) => {
        void Promise.resolve().then(work).catch(() => undefined);
      },
    };

    const mod = await Test.createTestingModule({
      providers: [
        TenantsService,
        AuditTrailService,
        { provide: PrismaService, useValue: prisma },
        { provide: SchoolInvitationsService, useValue: { issue: vi.fn(), send: vi.fn() } },
        { provide: TenantSummariesService, useValue: { getById: vi.fn() } },
        { provide: BulkAccountsService, useValue: { create: vi.fn() } },
        { provide: ConfigService, useValue: { get: vi.fn().mockImplementation((_k: string, def: unknown) => def) } },
        { provide: DomainProvisioningService, useValue: domains },
        { provide: TenantContextService, useValue: tenantContext },
      ],
    }).compile();
    service = mod.get(TenantsService);
  });

  it('retryDomain happy path: updates status to PROVISIONING and calls domains.provision', async () => {
    const result = await service.retryDomain('existing-id', { id: 'super1' });

    expect(result).toEqual({ domainStatus: 'PROVISIONING' });
    expect(prisma.tenant.update).toHaveBeenCalledWith({
      where: { id: 'existing-id' },
      data: { domainStatus: 'PROVISIONING', domainError: null },
    });
    expect(domains.provision).toHaveBeenCalledWith('existing-id', 'super1');
  });

  it('retryDomain throws NotFoundException when tenant not found', async () => {
    prisma.tenant.findFirst.mockResolvedValueOnce(null);

    await expect(service.retryDomain('nonexistent-id', { id: 'super1' })).rejects.toMatchObject({
      response: { code: 'TENANT_NOT_FOUND' },
    });
  });

  it('retryDomain leaves the school alone when nothing is automated', async () => {
    domains.isEnabled = () => false;

    await expect(service.retryDomain('existing-id', { id: 'super1' })).rejects.toMatchObject({
      response: { code: 'DOMAIN_AUTOMATION_DISABLED' },
    });
    expect(prisma.tenant.update).not.toHaveBeenCalled();
    expect(domains.provision).not.toHaveBeenCalled();
  });
});
