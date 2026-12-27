'use client';

import { useTranslations } from 'next-intl';

import { Surface } from '@/components/ui/card';
import { LongText } from '@/components/ui/long-text';
import { StatusChip } from '@/components/ui/status-chip';
import type { DisciplineIncident } from '@/lib/api/discipline';
import { useFormats } from '@/lib/i18n/use-formats';

/**
 * The incidents of their children, as a parent reads them: that something was noted and when,
 * then the facts. No table of faults, and no colour but the one of what is still open
 * (design-system/klasso/pages/vie-scolaire.md).
 */
export function IncidentNotes({ incidents }: { incidents: DisciplineIncident[] }) {
  const t = useTranslations('discipline');
  return (
    <ul aria-label={t('title')} className="max-w-[44rem] space-y-4">
      {incidents.map((incident) => (
        <li key={incident.id}>
          <IncidentNote incident={incident} />
        </li>
      ))}
    </ul>
  );
}

function IncidentNote({ incident }: { incident: DisciplineIncident }) {
  const t = useTranslations('discipline');
  const tCommon = useTranslations('common');
  const { day, list, longDay } = useFormats();
  const { occurredAt, studentName, type, description, sanction, status } = incident;
  return (
    <Surface className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h2 className="text-base font-semibold leading-6 text-foreground">
            {t('notedOn', { day: longDay(occurredAt) })}
          </h2>
          <p className="text-sm text-muted-foreground">
            {studentName} · <span className="tabular-nums">{day(occurredAt)}</span>
          </p>
        </div>
        <StatusChip domain="incident" value={status}>
          {t(`status.${status}`)}
        </StatusChip>
      </div>
      <LongText text={description} about={list([studentName, day(occurredAt)])} />
      <dl className="space-y-1 text-sm">
        {/* In ink: how serious it was is one of the facts, not an alarm. */}
        <div>
          <dt className="inline text-muted-foreground">
            {tCommon('label', { label: t('severityOf') })}
          </dt>{' '}
          <dd className="inline">{t(`severity.${type}`)}</dd>
        </div>
        {sanction && (
          <div>
            <dt className="inline text-muted-foreground">
              {tCommon('label', { label: t('sanction') })}
            </dt>{' '}
            <dd className="inline">{sanction}</dd>
          </div>
        )}
      </dl>
    </Surface>
  );
}
