'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { EditMenu } from '@/components/ui/edit-menu';
import { Illustration } from '@/components/ui/illustration';
import type { Activity, ActivityCategory } from '@/lib/api/activities';
import { CATEGORIES } from '@/lib/validation/activities.schemas';
import { ActivityCard, CATEGORY_LOOKS } from './activity-card';

/** Width of the picture of a category, in pixels. */
const CATEGORY_PICTURE_WIDTH = 112;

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

  /** What is done with it stays in sight; what corrects it is in the menu of the card. */
  function actionsOf(activity: Activity): ReactNode {
    const choices: { action: ActivityAction; label: string }[] = canWrite
      ? [
          { action: 'participants', label: t('participants') },
          { action: 'report', label: t(activity.report ? 'report' : 'writeReport') },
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
          <h2 className="mb-4 flex items-center gap-3 text-lg font-semibold leading-[1.625rem] text-foreground">
            <CategoryEmblem category={category} /> {t(`categories.${category}`)}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activities
              .filter((activity) => activity.category === category)
              .map((activity) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  actions={actionsOf(activity)}
                  menu={
                    canWrite && (
                      <EditMenu
                        name={activity.name}
                        className="-me-2 -mt-2.5"
                        onEdit={() => onOpen('edit', activity)}
                        onDelete={() => onOpen('delete', activity)}
                      />
                    )
                  }
                />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Before the name of a category: its picture, or its line icon when none was drawn. */
function CategoryEmblem({ category }: { category: ActivityCategory }) {
  const { picture, icon: Icon } = CATEGORY_LOOKS[category];
  if (!picture) {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-sunken text-muted-foreground">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }
  return (
    <Illustration
      name={picture}
      width={CATEGORY_PICTURE_WIDTH}
      className="shrink-0 rounded-lg border border-hairline"
    />
  );
}
