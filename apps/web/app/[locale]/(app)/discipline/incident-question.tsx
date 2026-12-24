'use client';

import { useTranslations } from 'next-intl';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import {
  deleteIncident,
  DISCIPLINE_KEY,
  resolveIncident,
  type DisciplineIncident,
} from '@/lib/api/discipline';
import { useFormats } from '@/lib/i18n/use-formats';

export interface IncidentQuestionProps {
  incident: DisciplineIncident;
  onDone: () => void;
  onCancel: () => void;
}

/** Which incident it is: « Lina Ben Ali, mercredi 14 octobre 2026 ». */
function useAbout({ studentName, occurredAt }: DisciplineIncident): string {
  const { list, longDay } = useFormats();
  return list([studentName, longDay(occurredAt)]);
}

/** Asks before an incident is closed: nothing opens it again. */
export function IncidentResolution({ incident, onDone, onCancel }: IncidentQuestionProps) {
  const t = useTranslations('discipline');
  const about = useAbout(incident);
  return (
    <ConfirmedAction
      title={t('resolveQuestion')}
      description={t('resolveText', { about })}
      confirmLabel={t('resolve')}
      act={(token) => resolveIncident(token, incident.id)}
      outdates={DISCIPLINE_KEY}
      done={t('resolved')}
      notDone={t('stillOpen')}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}

/** Asks before an incident disappears, for the parents of the child too. */
export function IncidentRemoval({ incident, onDone, onCancel }: IncidentQuestionProps) {
  const t = useTranslations('discipline');
  const tCommon = useTranslations('common');
  const about = useAbout(incident);
  return (
    <ConfirmedAction
      title={t('removeQuestion')}
      description={t('removeText', { about })}
      confirmLabel={tCommon('delete')}
      destructive
      act={(token) => deleteIncident(token, incident.id)}
      outdates={DISCIPLINE_KEY}
      done={t('removed')}
      notDone={t('notRemoved')}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}
