'use client';

import type { TenantBrand } from '@ecole-saas/shared';

import type { CreateTenantFormValues } from '@/lib/validation/tenant.schemas';

import { apiGet, apiPost } from './http';

const ADMIN_BASE = '/api/admin';

export type DomainProvisioningStatus = 'PROVISIONING' | 'ACTIVE' | 'FAILED' | 'NONE';

export interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  type: 'KINDERGARTEN' | 'PRIMARY_SCHOOL' | 'MIXED';
  locale: 'fr' | 'en' | 'ar' | 'es';
  brand: TenantBrand | null;
  createdAt: string;
  usersCount: number;
  adminOnboarded: boolean;
  inviteStatus: 'pending' | 'consumed' | 'expired' | null;
  /** Custom domain assigned to this tenant, if any. */
  customDomain: string | null;
  /** Current provisioning status of the custom domain. Defaults to 'NONE'. */
  domainStatus: DomainProvisioningStatus;
}

export interface RetryDomainResponse {
  domainStatus: DomainProvisioningStatus;
}

export interface InviteSummary {
  id: string;
  url: string;
  expiresAt: string;
}

export interface CreateTenantResponse {
  tenant: TenantSummary;
  /**
   * Null when domain automation is enabled: the invite email is sent later,
   * once the tenant's custom domain reaches ACTIVE. Present (legacy/path mode)
   * otherwise.
   */
  invite: InviteSummary | null;
  inviteEmailSent: boolean;
  /** Provisioning status of the tenant's custom domain at creation time. */
  domainStatus: DomainProvisioningStatus;
}

/** The shared error, under the name the screens of this module know. */
export { ApiError as AdminApiError } from './http';

export async function listTenants(token: string): Promise<TenantSummary[]> {
  return apiGet(`${ADMIN_BASE}/tenants`, token);
}

export async function getTenant(token: string, id: string): Promise<TenantSummary> {
  return apiGet(`${ADMIN_BASE}/tenants/${id}`, token);
}

export async function createTenant(
  token: string,
  values: CreateTenantFormValues,
): Promise<CreateTenantResponse> {
  const payload: Record<string, unknown> = { ...values };
  if (!payload.primaryColor) delete payload.primaryColor;
  return apiPost(`${ADMIN_BASE}/tenants`, token, payload);
}

export async function resendInvite(token: string, id: string): Promise<InviteSummary> {
  return apiPost(`${ADMIN_BASE}/tenants/${id}/resend-invite`, token);
}

/** Retry domain provisioning for a tenant. Returns the updated domain status. */
export async function retryTenantDomain(token: string, id: string): Promise<RetryDomainResponse> {
  return apiPost(`${ADMIN_BASE}/tenants/${id}/domain/retry`, token);
}

export type PersonaRole = 'TEACHER' | 'PARENT' | 'STAFF';

export interface PersonaInput {
  role: PersonaRole;
  email: string;
  firstName: string;
  lastName: string;
}

export interface SeededPersona {
  email: string;
  role: PersonaRole;
  inviteUrl: string;
  inviteExpiresAt: string;
}

export interface SeedPersonasResponse {
  created: SeededPersona[];
  skipped: string[];
}

/** Seed initial teacher/parent/staff accounts (+ invites) for a freshly created tenant. */
export async function seedTenantPersonas(
  token: string,
  tenantId: string,
  personas: PersonaInput[],
): Promise<SeedPersonasResponse> {
  return apiPost(`${ADMIN_BASE}/tenants/${tenantId}/personas`, token, { personas });
}
