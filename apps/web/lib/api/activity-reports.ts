'use client';

/**
 * G5 — Rapports d'activité PDF : API client + TanStack Query hooks.
 *
 * Mirrors `lib/api/activities.ts` (http helpers) for reads/writes. The signed
 * photo-upload flow mirrors `lib/api/observations.ts` (request upload URL → PUT
 * raw file → store finalUrl).
 *
 * All requests go through the existing Next.js proxy `/api/activities/*`
 * → NestJS `/api/activities/*`.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiBlob, apiGet, apiPost, uploadToStorage } from '@/lib/api/http';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { requireToken } from '@/lib/auth/require-token';
import { useResource, type UseResourceResult } from '@/lib/hooks/use-resource';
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

export interface ReportPhotoUploadUrl {
  uploadUrl: string;
  finalUrl: string;
  expiresIn: number;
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

/**
 * Request a signed upload URL for a report photo. The caller then PUTs the raw
 * file to `uploadUrl` and submits `finalUrl` inside `photoUrls`.
 */
export const requestReportPhotoUploadUrl = (
  token: string,
  activityId: string,
  contentType: string,
) =>
  apiPost<ReportPhotoUploadUrl>(`${BASE}/${activityId}/report/photo-upload-url`, token, {
    contentType,
  });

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

/**
 * Upload one photo for an activity report: request a signed URL, PUT the raw
 * file to it, and return the public `finalUrl` to store in `photoUrls`.
 */
export async function uploadReportPhoto(
  token: string,
  activityId: string,
  file: File,
): Promise<string> {
  const { uploadUrl, finalUrl } = await requestReportPhotoUploadUrl(
    token,
    activityId,
    file.type || 'application/octet-stream',
  );
  await uploadToStorage(uploadUrl, file);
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
