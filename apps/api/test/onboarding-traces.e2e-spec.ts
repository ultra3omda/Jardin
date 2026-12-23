/**
 * The first settings of a school by its director: what is kept of them, and what
 * they do not change.
 */
import { TenantStatus, UserRole, type Tenant } from '@prisma/client';
import type request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { AuditTrailService } from '../src/common/audit/audit-trail.service';
import { AccountsHarness } from './support/accounts-harness';

const BROWSER = 'Mozilla/5.0 (first settings)';

describe('The first settings of a school (e2e)', () => {
  let api: AccountsHarness;

  beforeAll(async () => {
    api = await AccountsHarness.start('onboarding');
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await api.stop();
  });

  /** A school whose director is about to confirm its name. */
  async function openSchool(
    overrides: Partial<Tenant> = {},
  ): Promise<{ id: string; directorId: string; confirm: (name: string) => request.Test }> {
    const { id } = await api.createSchool({
      name: 'Ecole des oliviers',
      status: TenantStatus.PENDING_ONBOARDING,
      ...(overrides as object),
    });
    const director = await api.createAccount(id, UserRole.SCHOOL_ADMIN);
    const { accessToken } = await api.login(director);
    const confirm = (name: string): request.Test =>
      api.http
        .post('/api/onboarding/complete')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('User-Agent', BROWSER)
        .send({ name });
    return { id, directorId: director.id, confirm };
  }

  const schoolNow = (id: string): Promise<Tenant> =>
    api.prisma.tenant.findUniqueOrThrow({ where: { id } });

  const traces = (tenantId: string) =>
    api.prisma.auditLog.findMany({ where: { tenantId, action: 'onboarding.completed' } });

  it('keeps who confirmed them, from where, and the name before and after', async () => {
    const school = await openSchool();

    await school.confirm('  École Les Oliviers ').expect(201);

    expect(await schoolNow(school.id)).toMatchObject({
      name: 'École Les Oliviers',
      status: TenantStatus.ACTIVE,
    });
    const [trace, ...others] = await traces(school.id);
    expect(others).toEqual([]);
    expect(trace).toMatchObject({
      userId: school.directorId,
      userAgent: BROWSER,
      ip: expect.any(String),
      metadata: {
        fields: ['name'],
        values: { name: { from: 'Ecole des oliviers', to: 'École Les Oliviers' } },
      },
    });
  });

  it('changes nothing when the trace cannot be written', async () => {
    const school = await openSchool();
    const record = vi
      .spyOn(api.moduleRef.get(AuditTrailService), 'record')
      .mockRejectedValueOnce(new Error('the journal is down'));

    await school.confirm('École Les Oliviers').expect(500);

    expect(record).toHaveBeenCalledOnce();
    expect(await schoolNow(school.id)).toMatchObject({
      name: 'Ecole des oliviers',
      status: TenantStatus.PENDING_ONBOARDING,
      onboardingCompletedAt: null,
    });
  });

  it('does not open again a school that was suspended', async () => {
    const school = await openSchool({
      status: TenantStatus.SUSPENDED,
      onboardingCompletedAt: new Date('2026-09-01T08:00:00Z'),
    });

    await school.confirm('École Les Oliviers');

    expect((await schoolNow(school.id)).status).toBe(TenantStatus.SUSPENDED);
  });
});
