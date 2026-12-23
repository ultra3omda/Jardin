import { z } from 'zod';

import type { ActivityReport } from '@/lib/api/activity-reports';

export const MAX_REPORT_PHOTOS = 20;

/**
 * G5 — Rapport d'activité (compte rendu PDF).
 * Validation du formulaire d'édition du rapport d'une activité.
 */
export const activityReportSchema = z.object({
  title: z.string().trim().min(1, 'Titre requis').max(160, '160 caractères maximum'),
  summary: z.string().trim().min(1, 'Résumé requis').max(5000, '5000 caractères maximum'),
  photoUrls: z.array(z.string()).max(MAX_REPORT_PHOTOS, `${MAX_REPORT_PHOTOS} photos maximum`),
  visibleToParent: z.boolean(),
});

export type ActivityReportValues = z.infer<typeof activityReportSchema>;

/** The fields of the form for a report, or for one still to be written. */
export function reportValues(report: ActivityReport | null): ActivityReportValues {
  return {
    title: report?.title ?? '',
    summary: report?.summary ?? '',
    photoUrls: report?.photoUrls ?? [],
    visibleToParent: report?.visibleToParent ?? true,
  };
}
