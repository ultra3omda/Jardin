'use client';

import { Bus, Music, Paintbrush, Shapes, Volleyball, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Surface } from '@/components/ui/card';
import { LongText } from '@/components/ui/long-text';
import type { Activity, ActivityCategory } from '@/lib/api/activities';
import type { SceneName } from '@/lib/illustrations/catalogue';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

interface CategoryLook {
  /** A category is not a status: a line icon and its name, never a colour of its own. */
  icon: LucideIcon;
  /** The picture drawn for the category. One that has none shows its icon. */
  picture?: SceneName;
}

export const CATEGORY_LOOKS: Record<ActivityCategory, CategoryLook> = {
  ART: { icon: Paintbrush, picture: 'activite-art' },
  MUSIC: { icon: Music, picture: 'activite-musique' },
  SPORT: { icon: Volleyball, picture: 'activite-sport' },
  OUTING: { icon: Bus, picture: 'activite-sortie' },
  OTHER: { icon: Shapes },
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
  /** Beside the name: how to correct it. */
  menu?: ReactNode;
}

export function ActivityCard({ activity, actions, menu }: ActivityCardProps) {
  const t = useTranslations('activities');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const { name, participantCount: count } = activity;
  const schedule = useScheduleOf(activity);
  return (
    <Surface asChild>
      <article aria-label={name} className="flex flex-col gap-3">
        {/* Its type is the title of the section it stands in: it is not said twice. */}
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 break-words text-base font-semibold leading-6 text-foreground">
            {name}
          </h3>
          {menu}
        </div>
        {activity.description && (
          <LongText
            text={activity.description}
            about={name}
            className="text-sm text-muted-foreground"
          />
        )}
        <div className="space-y-1 text-sm text-muted-foreground">
          {schedule && <p className="first-letter:capitalize">{schedule}</p>}
          {activity.location && <p className="break-words">{activity.location}</p>}
          {activity.className && (
            <p>{tCommon('labelled', { label: tField('class'), value: activity.className })}</p>
          )}
          {activity.responsibleName && (
            <p>
              {tCommon('labelled', { label: t('responsible'), value: activity.responsibleName })}
            </p>
          )}
          <p className="tabular-nums">{t('participantCount', { count })}</p>
        </div>
        {actions && (
          <div className="mt-auto flex flex-wrap gap-2 border-t border-hairline pt-4">
            {actions}
          </div>
        )}
      </article>
    </Surface>
  );
}
