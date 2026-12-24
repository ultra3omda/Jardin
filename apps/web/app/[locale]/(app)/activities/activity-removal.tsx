'use client';

import { useTranslations } from 'next-intl';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { deleteActivity, type Activity } from '@/lib/api/activities';

export interface ActivityRemovalProps {
  activity: Activity;
  onDone: () => void;
  onCancel: () => void;
}

/** Asks before an activity disappears, with its participants and its report. */
export function ActivityRemoval({
  activity: { id, name, report },
  onDone,
  onCancel,
}: ActivityRemovalProps) {
  const t = useTranslations('activities');
  const tCommon = useTranslations('common');
  return (
    <ConfirmedAction
      title={t('removeQuestion')}
      description={t(report ? 'removeWithReport' : 'removeText', { name })}
      confirmLabel={tCommon('delete')}
      destructive
      act={(token) => deleteActivity(token, id)}
      outdates={['activities']}
      done={t('removed')}
      notDone={t('notRemoved')}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}
