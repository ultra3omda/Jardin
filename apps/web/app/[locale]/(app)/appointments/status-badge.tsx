import { useTranslations } from 'next-intl';

import type { AppointmentStatus } from '@/lib/api/appointments';
import { cn } from '@/lib/utils';

const COLOURS: Record<AppointmentStatus, string> = {
  REQUESTED: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200',
  CONFIRMED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200',
  CANCELLED: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-200',
  COMPLETED: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-200',
  NO_SHOW: 'bg-slate-100 text-slate-800 dark:bg-navy-900/40 dark:text-slate-200',
};

export function StatusBadge({ status }: { status: AppointmentStatus }): JSX.Element {
  const t = useTranslations('appointments');
  return (
    <span
      className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium', COLOURS[status])}
    >
      {t(`statuses.${status}`)}
    </span>
  );
}
