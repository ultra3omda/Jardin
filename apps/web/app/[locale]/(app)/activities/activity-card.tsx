import { formatDateTimeIn } from '@ecole-saas/shared';
import type { ReactNode } from 'react';

import type { Activity, ActivityCategory } from '@/lib/api/activities';

export const CATEGORY_CONFIG: Record<
  ActivityCategory,
  { label: string; color: string; emoji: string }
> = {
  ART: { label: 'Arts & Culture', color: 'bg-pink-100 text-pink-800', emoji: '🎨' },
  MUSIC: { label: 'Musique', color: 'bg-purple-100 text-purple-800', emoji: '🎵' },
  SPORT: { label: 'Sport', color: 'bg-red-100 text-red-800', emoji: '⚽' },
  OUTING: { label: 'Sorties', color: 'bg-green-100 text-green-800', emoji: '🚌' },
  OTHER: { label: 'Autres', color: 'bg-slate-100 text-slate-700', emoji: '📌' },
};

/** When it takes place, on the clock of the school. Nothing when that is not decided. */
export function formatSchedule(
  { scheduledAt, durationMin }: Pick<Activity, 'scheduledAt' | 'durationMin'>,
  timeZone: string,
): string | null {
  if (!scheduledAt) return null;
  const date = formatDateTimeIn(timeZone, new Date(scheduledAt), 'fr', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return durationMin ? `${date} · ${durationMin} min` : date;
}

export interface ActivityCardProps {
  activity: Activity;
  timeZone: string;
  actions?: ReactNode;
}

export function ActivityCard({ activity, timeZone, actions }: ActivityCardProps) {
  const { name, participantCount } = activity;
  const schedule = formatSchedule(activity, timeZone);
  return (
    <article aria-label={name} className="space-y-3 rounded-xl border bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 break-words font-semibold text-navy-900">{name}</h3>
        <span
          className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_CONFIG[activity.category].color}`}
        >
          {participantCount} inscrit{participantCount > 1 ? 's' : ''}
        </span>
      </div>
      {activity.description && (
        <p className="whitespace-pre-line break-words text-sm text-muted-foreground">
          {activity.description}
        </p>
      )}
      {schedule && (
        <p className="text-xs text-muted-foreground first-letter:uppercase">{schedule}</p>
      )}
      {activity.location && <p className="text-xs text-muted-foreground">{activity.location}</p>}
      {activity.className && (
        <p className="text-xs text-muted-foreground">Classe : {activity.className}</p>
      )}
      {activity.responsibleName && (
        <p className="text-xs text-muted-foreground">
          <span aria-hidden="true">👤</span> Responsable : {activity.responsibleName}
        </p>
      )}
      {actions && <div className="flex flex-wrap gap-2 pt-1">{actions}</div>}
    </article>
  );
}
