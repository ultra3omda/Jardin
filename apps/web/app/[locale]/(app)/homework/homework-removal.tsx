'use client';

import { useTranslations } from 'next-intl';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { deleteHomework, HOMEWORK_KEY, type Homework } from '@/lib/api/homework';

export interface HomeworkRemovalProps {
  homework: Homework;
  onDone: () => void;
  onCancel: () => void;
}

/** Asks before a homework disappears, with what was recorded about it. */
export function HomeworkRemoval({
  homework: { id, title, submissionCount },
  onDone,
  onCancel,
}: HomeworkRemovalProps) {
  const t = useTranslations('homework');
  const tCommon = useTranslations('common');
  return (
    <ConfirmedAction
      title={t('removeQuestion')}
      description={t(submissionCount > 0 ? 'removeFollowedText' : 'removeText', { title })}
      confirmLabel={tCommon('delete')}
      destructive
      act={(token) => deleteHomework(token, id)}
      outdates={HOMEWORK_KEY}
      done={t('removed')}
      notDone={t('notRemoved')}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}
