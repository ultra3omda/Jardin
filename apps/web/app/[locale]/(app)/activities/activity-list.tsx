'use client';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import type { Activity } from '@/lib/api/activities';
import { useSchoolTimeZone } from '@/lib/api/classroom';
import { CATEGORIES } from '@/lib/validation/activities.schemas';
import { ActivityCard, CATEGORY_CONFIG } from './activity-card';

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
  const timeZone = useSchoolTimeZone();
  const categories = CATEGORIES.filter((category) =>
    activities.some((activity) => activity.category === category),
  );

  function actionsOf(activity: Activity): ReactNode {
    const choices: { action: ActivityAction; label: string }[] = canWrite
      ? [
          { action: 'participants', label: 'Participants' },
          { action: 'report', label: activity.report ? 'Rapport' : 'Écrire le rapport' },
          { action: 'edit', label: 'Modifier' },
          { action: 'delete', label: 'Supprimer' },
        ]
      : [{ action: 'read', label: 'Voir le rapport' }];
    if (!canWrite && !activity.report) return null;
    return choices.map(({ action, label }) => (
      <Button
        key={action}
        variant="outline"
        size="sm"
        aria-label={`${label} : ${activity.name}`}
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
            <span aria-hidden="true">{CATEGORY_CONFIG[category].emoji}</span>{' '}
            {CATEGORY_CONFIG[category].label}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activities
              .filter((activity) => activity.category === category)
              .map((activity) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  timeZone={timeZone}
                  actions={actionsOf(activity)}
                />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
