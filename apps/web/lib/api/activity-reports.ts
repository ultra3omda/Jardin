'use client';

/**
 * G5 — Rapports d'activité PDF : API client + TanStack Query hooks.
 *
 * Mirrors `lib/api/activities.ts` (http helpers) for reads/writes. The photos are sent
 * as in `lib/api/observations.ts`: the report keeps the address of each.
 *
 * All requests go through the existing Next.js proxy `/api/activities/*`
 * → NestJS `/api/activities/*`.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiBlob, apiGet, apiPost, sendToStorage, type UploadedFile } from '@/lib/api/http';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { requireToken } from '@/lib/auth/require-token';
import { useResource, type UseResourceResult } from '@/lib/hooks/use-resource';
import { readyToSend } from '@/lib/ui/resize-image';
import { saveFile } from '@/lib/ui/save-file';
import type { WrittenReport } from './activities';

const BASE = '/api/activities';

// ─── Domain types ────────────────────────────────────────────────────────────

export interface ActivityReport extends WrittenReport {
  id: string;
  activityId: string;
}

export interface UpsertActivityReportInput {
  title: string;
  summary: string;
  photoUrls?: string[];
  visibleToParent?: boolean;
}

// ─── Data layer ──────────────────────────────────────────────────────────────

/** GET the report for an activity — resolves to `null` when none exists yet. */
export const getActivityReport = (token: string, activityId: string) =>
  apiGet<ActivityReport | null>(`${BASE}/${activityId}/report`, token);

/** Create/update the activity's report (idempotent — 1 report per activity). */
export const upsertActivityReport = (
  token: string,
  activityId: string,
  input: UpsertActivityReportInput,
) => apiPost<ActivityReport>(`${BASE}/${activityId}/report`, token, input);

// ─── Query keys ──────────────────────────────────────────────────────────────

export const activityReportKey = (activityId: string) =>
  ['activity-report', activityId] as const;

// ─── Read hooks ──────────────────────────────────────────────────────────────

export function useActivityReport(activityId: string): UseResourceResult<ActivityReport | null> {
  return useResource(activityReportKey(activityId), (token) =>
    getActivityReport(token, activityId),
  );
}

// ─── Write hooks ─────────────────────────────────────────────────────────────

export function useUpsertActivityReport(activityId: string) {
  const token = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpsertActivityReportInput) =>
      upsertActivityReport(requireToken(token), activityId, input),
    onSuccess: (report) => {
      qc.setQueryData(activityReportKey(activityId), report);
      // The list says which activities have a report.
      return qc.invalidateQueries({ queryKey: ['activities'] });
    },
  });
}

// ─── Photo upload helper ─────────────────────────────────────────────────────

/** Sends one photo for the report of an activity, and gives the address to save with it. */
export async function uploadReportPhoto(
  token: string,
  activityId: string,
  file: File,
): Promise<string> {
  const photo = await readyToSend(file);
  const path = `${BASE}/${activityId}/report/photo-upload-url`;
  const { finalUrl } = await sendToStorage<UploadedFile>(token, path, photo);
  return finalUrl;
}

// ─── PDF download ────────────────────────────────────────────────────────────

/** Saves the PDF of the report. A parent receives one that names their own children only. */
export async function downloadActivityReportPdf(
  token: string,
  activityId: string,
  fileName: string,
): Promise<void> {
  const report = await apiBlob(`${BASE}/${activityId}/report/pdf`, token);
  // A new tab would be blocked: the request came between the press and its opening.
  saveFile(report, `${fileName}.pdf`);
}
