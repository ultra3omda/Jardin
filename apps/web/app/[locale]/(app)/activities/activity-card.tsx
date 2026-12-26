'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { LongText } from '@/components/ui/long-text';
import type { Activity, ActivityCategory } from '@/lib/api/activities';
import type { SceneName } from '@/lib/illustrations/catalogue';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

interface CategoryLook {
  color: string;
  emoji: string;
  /** The picture drawn for the category. One that has none keeps its emoji. */
  picture?: SceneName;
}

export const CATEGORY_LOOKS: Record<ActivityCategory, CategoryLook> = {
  ART: { color: 'bg-category-4 text-category-4-ink', emoji: '🎨', picture: 'activite-art' },
  MUSIC: { color: 'bg-category-3 text-category-3-ink', emoji: '🎵', picture: 'activite-musique' },
  SPORT: { color: 'bg-category-7 text-category-7-ink', emoji: '⚽', picture: 'activite-sport' },
  OUTING: { color: 'bg-category-6 text-category-6-ink', emoji: '🚌', picture: 'activite-sortie' },
  OTHER: { color: 'bg-category-8 text-category-8-ink', emoji: '📌' },
};

const DAY: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
};

/** When it takes place, on the clock of the school. Nothing when that is not decided. */
export function useScheduleOf({ scheduledAt, durationMin }: Activity): string | null {
  const t = useTranslations('activities');
  const { dayOf, list, time } = useFormats();
  if (!scheduledAt) return null;
  const at = [dayOf(scheduledAt, DAY), time(scheduledAt)];
  return list(durationMin ? [...at, t('minutes', { minutes: durationMin })] : at);
}

export interface ActivityCardProps {
  activity: Activity;
  actions?: ReactNode;
}

export function ActivityCard({ activity, actions }: ActivityCardProps) {
  const t = useTranslations('activities');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const { name, participantCount: count } = activity;
  const schedule = useScheduleOf(activity);
  return (
    <article aria-label={name} className="space-y-3 rounded-xl border bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 break-words font-semibold text-navy-900">{name}</h3>
        <span
          className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_LOOKS[activity.category].color}`}
        >
          {t('participantCount', { count })}
        </span>
      </div>
      {activity.description && (
        <LongText
          text={activity.description}
          about={name}
          className="text-sm text-muted-foreground"
        />
      )}
      {schedule && (
        <p className="text-xs text-muted-foreground first-letter:uppercase">{schedule}</p>
      )}
      {activity.location && <p className="text-xs text-muted-foreground">{activity.location}</p>}
      {activity.className && (
        <p className="text-xs text-muted-foreground">
          {tCommon('labelled', { label: tField('class'), value: activity.className })}
        </p>
      )}
      {activity.responsibleName && (
        <p className="text-xs text-muted-foreground">
          {tCommon('labelled', { label: t('responsible'), value: activity.responsibleName })}
        </p>
      )}
      {actions && <div className="flex flex-wrap gap-2 pt-1">{actions}</div>}
    </article>
  );
}
