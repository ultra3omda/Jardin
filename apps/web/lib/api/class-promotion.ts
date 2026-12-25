'use client';

import { apiGet, apiPost } from './http';

/** G7 — Moving the pupils of every class to the next school year, or out of the school. */
const BASE = '/api/classes/promote';

/** The target of the pupils who leave the school. */
export const GRADUATED = 'GRADUATED';

/** `{ id: target }`: the id of a class of the target year, or `GRADUATED`. */
export type PromotionTargets = Record<string, string>;

export interface PromotionInput {
  fromYear: string;
  toYear: string;
  /** By class. One that is left out is ignored. */
  mapping: PromotionTargets;
  /** By pupil, for those who do not follow their class. */
  exceptions: PromotionTargets;
}

export interface PromotionPlanRow {
  fromClassId: string;
  fromClassName: string;
  studentCount: number;
  action: 'PROMOTE' | 'GRADUATE' | 'SKIP';
  toClassId: string | null;
  toClassName: string | null;
  /** The target is not a class of the target year: the promotion would be refused. */
  isTargetMissing: boolean;
}

export type LeftBehindReason = 'NO_CLASS' | 'CLASS_DELETED' | 'CLASS_IGNORED' | 'OTHER_YEAR';

/** A current pupil who would be in no class of the target year. */
export interface LeftBehindPupil {
  studentId: string;
  firstName: string;
  lastName: string;
  className: string | null;
  schoolYear: string | null;
  reason: LeftBehindReason;
}

export interface PromotionPreview {
  plan: PromotionPlanRow[];
  /** Pupils who would move or leave. */
  total: number;
  leftBehind: LeftBehindPupil[];
}

export interface PromotionResult {
  /** Pupils who moved, those who left the school included. */
  promoted: number;
  graduated: number;
  logId: string;
}

export interface PastPromotion {
  id: string;
  fromYear: string;
  toYear: string;
  studentCount: number;
  executedAt: string;
  executedBy: { firstName: string; lastName: string } | null;
  undoneAt: string | null;
  /** `false` once undone, and for those done before the moves were recorded. */
  canBeUndone: boolean;
}

export interface PromotionUndone {
  /** Pupils back in their former class. */
  restored: number;
  /** Pupils left where they are, because they have moved since. */
  left: number;
}

/** What a promotion would do. Writes nothing. */
export function previewPromotion(token: string, input: PromotionInput): Promise<PromotionPreview> {
  return apiPost(`${BASE}/preview`, token, input);
}

export function commitPromotion(token: string, input: PromotionInput): Promise<PromotionResult> {
  return apiPost(`${BASE}/commit`, token, input);
}

/** The latest promotions, the most recent first. */
export async function listPromotions(token: string): Promise<PastPromotion[]> {
  const { items } = await apiGet<{ items: PastPromotion[] }>(`${BASE}/history`, token);
  return items;
}

export function undoPromotion(token: string, id: string): Promise<PromotionUndone> {
  return apiPost(`${BASE}/${id}/undo`, token);
}
