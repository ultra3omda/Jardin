'use client';

import type { InviteStatus, InviteSummary, SentInvite } from './admin-tenants';
import { apiGet, apiPatch, apiPost, uploadToStorage } from './http';

const BASE = '/api/commercial';
const PDF = 'application/pdf';

export type TenantType = 'KINDERGARTEN' | 'PRIMARY_SCHOOL' | 'MIXED';
export type TenantStatus = 'PENDING_ONBOARDING' | 'ACTIVE' | 'SUSPENDED';
export type Locale = 'fr' | 'en' | 'ar' | 'es';

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  type: TenantType;
  locale: Locale;
  status: TenantStatus;
  onboardingCompleted: boolean;
  createdAt: string;
  /** Stays `consumed` once somebody has answered. */
  inviteStatus: InviteStatus;
  invitedEmail: string | null;
  contractsCount: number;
}

export interface CommercialAgent {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  /** An agent whose account was closed can no longer sign in. */
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

/** A signed contract, whose file has been sent beforehand. */
export interface ContractInput {
  reference?: string;
  fileKey: string;
  fileName: string;
  signedAt: string;
  startDate: string;
  endDate?: string;
  notes?: string;
}

export interface CreateOrganizationInput {
  name: string;
  slug: string;
  type: TenantType;
  locale?: Locale;
  adminEmail: string;
  adminFirstName: string;
  adminLastName: string;
  contract?: ContractInput;
}

export interface CreateOrganizationResponse {
  organization: OrganizationSummary;
  invite: InviteSummary;
  inviteEmailSent: boolean;
}

export function listOrganizations(token: string): Promise<OrganizationSummary[]> {
  return apiGet<OrganizationSummary[]>(`${BASE}/organizations`, token);
}

export function createOrganization(
  token: string,
  input: CreateOrganizationInput,
): Promise<CreateOrganizationResponse> {
  return apiPost<CreateOrganizationResponse>(`${BASE}/organizations`, token, input);
}

/** Replaces the invitation of a school nobody directs yet. A corrected address is remembered. */
export function resendOrganizationInvite(
  token: string,
  id: string,
  email: string,
): Promise<SentInvite> {
  return apiPost(`${BASE}/organizations/${id}/resend-invite`, token, { email });
}

/** Sends the file straight to the storage. Returns the key that names it in a contract. */
export async function sendContractFile(token: string, file: File): Promise<string> {
  const { uploadUrl, fileKey } = await apiPost<{ uploadUrl: string; fileKey: string }>(
    `${BASE}/contracts/upload-url`,
    token,
    { fileName: file.name, contentType: PDF },
  );
  await uploadToStorage(uploadUrl, file, PDF);
  return fileKey;
}

export function attachContract(
  token: string,
  organizationId: string,
  contract: ContractInput,
): Promise<{ id: string }> {
  return apiPost(`${BASE}/organizations/${organizationId}/contract`, token, contract);
}

/** Where the last contract can be read, for a few minutes. */
export function getContractLink(
  token: string,
  organizationId: string,
): Promise<{ url: string; fileName: string }> {
  return apiGet(`${BASE}/organizations/${organizationId}/contract`, token);
}

/** Every agent, with those whose account was closed. */
export function listAgents(token: string): Promise<CommercialAgent[]> {
  return apiGet<CommercialAgent[]>(`${BASE}/agents?includeInactive=true`, token);
}

export function setAgentActive(
  token: string,
  id: string,
  isActive: boolean,
): Promise<CommercialAgent> {
  return apiPatch<CommercialAgent>(`${BASE}/agents/${id}`, token, { isActive });
}

export function createAgent(
  token: string,
  input: { email: string; firstName: string; lastName: string; password: string },
): Promise<CommercialAgent> {
  return apiPost<CommercialAgent>(`${BASE}/agents`, token, input);
}
