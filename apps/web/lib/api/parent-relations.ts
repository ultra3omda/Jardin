'use client';

import { apiDelete, apiGet, apiPatch, apiPost } from './http';

/**
 * V3-A — Lien parent ↔ élève : API client web.
 * Miroir de NestJS apps/api/src/parent-relations/parent-relations.controller.ts.
 * Toutes les requêtes passent par le proxy Next.js `/api/parent-relations*`.
 */
const BASE = '/api/parent-relations';

export type RelationType = 'FATHER' | 'MOTHER' | 'LEGAL_GUARDIAN' | 'OTHER';

export interface ParentSummary {
  id: string;
  firstName: string;
  lastName: string;
  /** `false` once the account is closed: the parent reads nothing any more. */
  isActive: boolean;
  /** Left out for a teacher. */
  email?: string;
  /** For the direction only. */
  phone?: string | null;
}

export interface StudentSummary {
  id: string;
  firstName: string;
  lastName: string;
  classroom: string;
}

export interface ParentRelation {
  id: string;
  parentUserId: string;
  studentId: string;
  relationType: RelationType;
  isPrimaryContact: boolean;
  createdAt: string;
  parent?: ParentSummary;
  student?: StudentSummary;
}

export interface ListParentRelationsResponse {
  items: ParentRelation[];
  total: number;
}

export interface CreateParentRelationPayload {
  parentUserId: string;
  studentId: string;
  relationType: RelationType;
  isPrimaryContact?: boolean;
}

export interface UpdateParentRelationPayload {
  relationType?: RelationType;
  isPrimaryContact?: boolean;
}

export async function listParentRelations(
  token: string,
  query: { studentId?: string; parentUserId?: string },
): Promise<ListParentRelationsResponse> {
  const sp = new URLSearchParams();
  if (query.studentId) sp.set('studentId', query.studentId);
  if (query.parentUserId) sp.set('parentUserId', query.parentUserId);
  return apiGet(`${BASE}?${sp.toString()}`, token);
}

export async function createParentRelation(
  token: string,
  payload: CreateParentRelationPayload,
): Promise<ParentRelation> {
  return apiPost(BASE, token, payload);
}

export async function updateParentRelation(
  token: string,
  id: string,
  payload: UpdateParentRelationPayload,
): Promise<ParentRelation> {
  return apiPatch(`${BASE}/${id}`, token, payload);
}

export async function deleteParentRelation(token: string, id: string): Promise<void> {
  return apiDelete(`${BASE}/${id}`, token);
}
