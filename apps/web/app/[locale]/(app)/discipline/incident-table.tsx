'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { LongText } from '@/components/ui/long-text';
import type { DisciplineIncident, DisciplineSeverity } from '@/lib/api/discipline';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

export type IncidentAction = 'edit' | 'resolve' | 'delete';

export interface IncidentTableProps {
  incidents: DisciplineIncident[];
  /** Left out for those who only read. */
  onOpen?: (action: IncidentAction, incident: DisciplineIncident) => void;
}

const CELL = 'px-4 py-3 align-top';
const BADGE =
  'inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium';

const SEVERITY_BADGE: Record<DisciplineSeverity, string> = {
  MINOR: 'bg-yellow-100 text-yellow-800',
  MAJOR: 'bg-orange-100 text-orange-800',
  SUSPENSION: 'bg-red-100 text-red-800',
};

export function IncidentTable({ incidents, onOpen }: IncidentTableProps) {
  const t = useTranslations('discipline');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const columns = [
    tField('date'),
    tField('student'),
    t('severityOf'),
    tField('description'),
    t('sanction'),
    tField('status'),
    ...(onOpen ? [tCommon('actions')] : []),
  ];
  return (
    <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
            {columns.map((column) => (
              <th key={column} scope="col" className="px-4 py-3">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => (
            <IncidentRow key={incident.id} incident={incident} onOpen={onOpen} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function IncidentRow({
  incident,
  onOpen,
}: { incident: DisciplineIncident } & Pick<IncidentTableProps, 'onOpen'>) {
  const t = useTranslations('discipline');
  const { day, list } = useFormats();
  const { occurredAt, studentName, type, description, sanction, status } = incident;
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <td className={`${CELL} tabular-nums text-muted-foreground`}>{day(occurredAt)}</td>
      <td className={`${CELL} font-medium`}>{studentName}</td>
      <td className={CELL}>
        <span className={`${BADGE} ${SEVERITY_BADGE[type]}`}>{t(`severity.${type}`)}</span>
      </td>
      <td className={`${CELL} max-w-xs text-muted-foreground`}>
        <LongText text={description} about={list([studentName, day(occurredAt)])} />
      </td>
      <td className={`${CELL} text-muted-foreground`}>{sanction ?? '—'}</td>
      <td className={CELL}>
        <span
          className={`${BADGE} ${status === 'RESOLVED' ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-700'}`}
        >
          {t(`status.${status}`)}
        </span>
      </td>
      {onOpen && (
        <td className={CELL}>
          <IncidentActions incident={incident} onOpen={(action) => onOpen(action, incident)} />
        </td>
      )}
    </tr>
  );
}

function IncidentActions({
  incident: { studentName, occurredAt, status },
  onOpen,
}: {
  incident: DisciplineIncident;
  onOpen: (action: IncidentAction) => void;
}) {
  const t = useTranslations('discipline');
  const tCommon = useTranslations('common');
  const { day, list } = useFormats();
  const about = list([studentName, day(occurredAt)]);
  const actions: { action: IncidentAction; label: string }[] = [
    { action: 'edit', label: tCommon('edit') },
    ...(status === 'OPEN' ? [{ action: 'resolve' as const, label: t('resolve') }] : []),
    { action: 'delete', label: tCommon('delete') },
  ];
  return (
    <div className="flex gap-2">
      {actions.map(({ action, label }) => (
        <Button
          key={action}
          variant="outline"
          size="sm"
          aria-label={tCommon('labelled', { label, value: about })}
          onClick={() => onOpen(action)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
