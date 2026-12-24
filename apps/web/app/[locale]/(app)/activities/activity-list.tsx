'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import type { Activity } from '@/lib/api/activities';
import { CATEGORIES } from '@/lib/validation/activities.schemas';
import { ActivityCard, CATEGORY_LOOKS } from './activity-card';

/** What can be opened from the card of an activity. */
export type ActivityAction = 'read' | 'participants' | 'report' | 'edit' | 'delete';

export interface ActivityListProps {
  activities: Activity[];
  /** The direction and the teachers write; the parents read. */
  canWrite: boolean;
  onOpen: (action: ActivityAction, activity: Activity) => void;
}

/** The activities by category, the latest first in each. */
export function ActivityList({ activities, canWrite, onOpen }: ActivityListProps) {
  const t = useTranslations('activities');
  const tCommon = useTranslations('common');
  const categories = CATEGORIES.filter((category) =>
    activities.some((activity) => activity.category === category),
  );

  function actionsOf(activity: Activity): ReactNode {
    const choices: { action: ActivityAction; label: string }[] = canWrite
      ? [
          { action: 'participants', label: t('participants') },
          { action: 'report', label: t(activity.report ? 'report' : 'writeReport') },
          { action: 'edit', label: tCommon('edit') },
          { action: 'delete', label: tCommon('delete') },
        ]
      : [{ action: 'read', label: t('readReport') }];
    if (!canWrite && !activity.report) return null;
    return choices.map(({ action, label }) => (
      <Button
        key={action}
        variant="outline"
        size="sm"
        aria-label={tCommon('labelled', { label, value: activity.name })}
        onClick={() => onOpen(action, activity)}
      >
        {label}
      </Button>
    ));
  }

  return (
    <div className="space-y-8">
      {categories.map((category) => (
        <section key={category}>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-navy-900">
            <span aria-hidden="true">{CATEGORY_LOOKS[category].emoji}</span>{' '}
            {t(`categories.${category}`)}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activities
              .filter((activity) => activity.category === category)
              .map((activity) => (
                <ActivityCard key={activity.id} activity={activity} actions={actionsOf(activity)} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
