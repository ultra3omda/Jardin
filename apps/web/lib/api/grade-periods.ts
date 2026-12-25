'use client';

import { useResource, type UseResourceResult } from '@/lib/hooks/use-resource';

import { useGradebookWrite } from './gradebook-write';
import { apiDelete, apiGet, apiPatch, apiPost } from './http';
import { withQuery } from './query-string';

const BASE = '/api/grade-periods';

/** A term of a school year. A closed one no longer accepts any change of a mark. */
export interface GradePeriod {
  id: string;
  name: string;
  schoolYear: string;
  startDate: string;
  endDate: string;
  isClosed: boolean;
}

/** What the settings page asks for; the days are written YYYY-MM-DD. */
export interface GradePeriodInput {
  name: string;
  schoolYear?: string;
  startDate: string;
  endDate: string;
}

/** The terms of one school year, or of all of them, the latest year first. */
export function useGradePeriods(
  schoolYear?: string,
  options?: { enabled?: boolean },
): UseResourceResult<{ items: GradePeriod[] }> {
  return useResource(
    ['grade-periods', schoolYear ?? 'all'],
    (token) => apiGet(withQuery(BASE, { schoolYear }), token),
    options,
  );
}

export const useCreateGradePeriod = () =>
  useGradebookWrite((token, input: GradePeriodInput) => apiPost<GradePeriod>(BASE, token, input));

/** Renames, moves, closes (`isClosed: true`) or reopens a term. */
export const useUpdateGradePeriod = () =>
  useGradebookWrite(
    (
      token,
      { id, ...changes }: { id: string } & Partial<GradePeriodInput & { isClosed: boolean }>,
    ) => apiPatch<GradePeriod>(`${BASE}/${id}`, token, changes),
  );

export const useDeleteGradePeriod = () =>
  useGradebookWrite((token, id: string) => apiDelete(`${BASE}/${id}`, token));
