'use client';

import { apiDelete, apiGet, apiPost } from './http';

/**
 * Admin invite-tokens API client.
 * All requests proxy through `/api/admin` → NestJS `/api/admin/invite-tokens`.
 *
 * Field names mirror the API DTOs exactly (the proxy is a pure passthrough with
 * no field mapping): `invitedEmail` / `intendedRole` / `expiresInDays` on the way
 * in, and `invitedEmail` / `intendedRole` / `consumedAt` / `status` on the way out.
 */

const BASE = '/api/admin/invite-tokens';

export type InviteRole = 'SCHOOL_ADMIN' | 'TEACHER' | 'PARENT' | 'STAFF';

export type InviteTokenStatus = 'pending' | 'consumed' | 'expired';

/** List item returned by GET /admin/invite-tokens (matches InviteTokenListItemDto). */
export interface InviteToken {
  id: string;
  invitedEmail: string | null;
  intendedRole: InviteRole;
  createdAt: string;
  expiresAt: string;
  consumedAt: string | null;
  status: InviteTokenStatus;
  /** The school it opens; null when whoever answers creates one. */
  tenantId: string | null;
  organizationName: string | null;
}

/**
 * Result of POST /admin/invite-tokens (matches InviteTokenCreatedDto).
 * The plaintext `token` and `url` are returned ONCE and never persisted
 * server-side — surface them to the operator immediately.
 */
export interface CreateInviteTokenResult {
  id: string;
  token: string;
  url: string;
  invitedEmail: string | null;
  intendedRole: InviteRole;
  expiresAt: string;
}

export interface CreateInviteTokenPayload {
  /** If set, the register flow rejects any email that does not match this one. */
  invitedEmail?: string;
  /** Token lifetime in days (1–90). Defaults to 7 server-side. */
  expiresInDays?: number;
}

export async function listInviteTokens(token: string): Promise<InviteToken[]> {
  return apiGet(BASE, token);
}

export async function createInviteToken(
  token: string,
  payload: CreateInviteTokenPayload,
): Promise<CreateInviteTokenResult> {
  return apiPost(BASE, token, payload);
}

export async function revokeInviteToken(
  token: string,
  id: string,
): Promise<void> {
  return apiDelete(`${BASE}/${id}`, token);
}
