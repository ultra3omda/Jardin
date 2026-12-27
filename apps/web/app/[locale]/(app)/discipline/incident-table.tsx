'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { LongText } from '@/components/ui/long-text';
import { StatusChip } from '@/components/ui/status-chip';
import type { DisciplineIncident } from '@/lib/api/discipline';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

export type IncidentAction = 'edit' | 'resolve' | 'delete';

export interface IncidentTableProps {
  incidents: DisciplineIncident[];
  /** Left out for those who only read. */
  onOpen?: (action: IncidentAction, incident: DisciplineIncident) => void;
}

/** Seven columns on one screen: a little less room between them than elsewhere. */
const COLUMN = 'px-3 first:ps-4 last:pe-4';
/** A description may take several lines: every cell starts at the top. */
const CELL = `${COLUMN} py-2.5 align-top`;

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
  ];
  return (
    <Table label={t('title')}>
      <TableHead>
        {columns.map((column) => (
          <Th key={column} className={COLUMN}>
            {column}
          </Th>
        ))}
        {onOpen && (
          <Th isActions className={COLUMN}>
            {tCommon('actions')}
          </Th>
        )}
      </TableHead>
      <TableBody>
        {incidents.map((incident) => (
          <IncidentRow key={incident.id} incident={incident} onOpen={onOpen} />
        ))}
      </TableBody>
    </Table>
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
    <Tr>
      <Td className={`${CELL} whitespace-nowrap tabular-nums text-muted-foreground`}>
        {day(occurredAt)}
      </Td>
      <Td className={`${CELL} whitespace-nowrap font-medium`}>{studentName}</Td>
      <Td className={CELL}>
        <StatusChip domain="discipline" value={type}>
          {t(`severity.${type}`)}
        </StatusChip>
      </Td>
      <Td className={`${CELL} max-w-xs text-muted-foreground`}>
        <LongText text={description} about={list([studentName, day(occurredAt)])} />
      </Td>
      <Td className={`${CELL} text-muted-foreground`}>{sanction ?? '—'}</Td>
      <Td className={CELL}>
        <StatusChip domain="incident" value={status}>
          {t(`status.${status}`)}
        </StatusChip>
      </Td>
      {onOpen && (
        // Room for two buttons side by side: the third goes under them.
        <Td className={`${CELL} min-w-[13.5rem]`}>
          <IncidentActions incident={incident} onOpen={(action) => onOpen(action, incident)} />
        </Td>
      )}
    </Tr>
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
    <div className="flex flex-wrap justify-end gap-2">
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
