'use client';

import { useTranslations } from 'next-intl';

import { StatusChip } from '@/components/ui/status-chip';

/** In the order a roll call offers them. */
export const ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

/** Whether a pupil was there: a shape, a word and a colour (design-system/klasso/pages/appel-presences.md). */
export function AttendanceStatusBadge({ status }: { status: AttendanceStatus }) {
  const t = useTranslations('rollCall.status');
  return (
    <StatusChip domain="attendance" value={status}>
      {t(status)}
    </StatusChip>
  );
}
