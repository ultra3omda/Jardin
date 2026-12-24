import { z } from 'zod';

import type { ActivityReport } from '@/lib/api/activity-reports';

export const MAX_REPORT_PHOTOS = 20;
const TITLE_MAX = 160;
const SUMMARY_MAX = 5000;

/** What was written after an activity, as the form of the report gives it. */
export const activityReportSchema = z.object({
  title: z.string().trim().min(1).max(TITLE_MAX),
  summary: z.string().trim().min(1).max(SUMMARY_MAX),
  photoUrls: z.array(z.string()).max(MAX_REPORT_PHOTOS),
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
