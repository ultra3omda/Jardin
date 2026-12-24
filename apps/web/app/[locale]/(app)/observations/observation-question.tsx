'use client';

import { useTranslations } from 'next-intl';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import {
  deleteObservation,
  OBSERVATIONS_KEY,
  updateObservation,
  type Observation,
} from '@/lib/api/observations';

export interface ObservationQuestionProps {
  observation: Observation;
  onDone: () => void;
  onCancel: () => void;
}

/** Asks before an observation disappears, for the parents too when they can read it. */
export function ObservationRemoval({ observation, onDone, onCancel }: ObservationQuestionProps) {
  const t = useTranslations('observations');
  const tCommon = useTranslations('common');
  const { id, title, studentName: name, visibleToParent } = observation;
  return (
    <ConfirmedAction
      title={t('removeQuestion')}
      description={t(visibleToParent ? 'removeShared' : 'removePrivate', { title, name })}
      confirmLabel={tCommon('delete')}
      destructive
      act={(token) => deleteObservation(token, id)}
      outdates={OBSERVATIONS_KEY}
      done={t('removed')}
      notDone={t('notRemoved')}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}

/** Asks before the parents are told about an observation: that cannot be taken back. */
export function ObservationSharing({ observation, onDone, onCancel }: ObservationQuestionProps) {
  const t = useTranslations('observations');
  const { id, title, studentName: name, visibleToParent: isShared } = observation;
  const texts = isShared
    ? {
        title: t('hideQuestion'),
        description: t('hideText', { title, name }),
        confirmLabel: t('hideAction'),
        done: t('hidden'),
        notDone: t('stillShared'),
      }
    : {
        title: t('shareQuestion'),
        description: t('shareText', { title, name }),
        confirmLabel: t('shareAction'),
        done: t('shared'),
        notDone: t('stillPrivate'),
      };
  return (
    <ConfirmedAction
      {...texts}
      act={(token) => updateObservation(token, id, { visibleToParent: !isShared })}
      outdates={OBSERVATIONS_KEY}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}
