'use client';

import { useTranslations } from 'next-intl';

/** In the order a roll call offers them. */
export const ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_STATUS_TONE: Record<AttendanceStatus, string> = {
  PRESENT: 'bg-green-100 text-green-800 border-green-300',
  ABSENT: 'bg-red-100 text-red-800 border-red-300',
  LATE: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  EXCUSED: 'bg-slate-100 text-slate-700 border-slate-300',
};

export function AttendanceStatusBadge({ status }: { status: AttendanceStatus }) {
  const t = useTranslations('rollCall.status');
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${ATTENDANCE_STATUS_TONE[status]}`}
    >
      {t(status)}
    </span>
  );
}
