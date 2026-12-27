'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import {
  Table,
  TableBody,
  TableHead,
  Td,
  Th,
  Tr,
  UnderName,
  WIDE_ONLY,
} from '@/components/ui/data-table';
import { EditMenu } from '@/components/ui/edit-menu';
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
    { name: tField('date'), className: WIDE_ONLY },
    { name: tField('student') },
    { name: t('severityOf'), className: WIDE_ONLY },
    { name: tField('description'), className: WIDE_ONLY },
    { name: t('sanction'), className: WIDE_ONLY },
    { name: tField('status') },
  ];
  return (
    <Table label={t('title')}>
      <TableHead>
        {columns.map(({ name, className }) => (
          <Th key={name} className={cn(COLUMN, className)}>
            {name}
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
  // Read by teachers too, who have no window to open: a phone shows it as well.
  const story = <LongText text={description} about={list([studentName, day(occurredAt)])} />;
  const severity = (
    <StatusChip domain="discipline" value={type}>
      {t(`severity.${type}`)}
    </StatusChip>
  );
  return (
    <Tr>
      <Td className={cn(CELL, WIDE_ONLY, 'whitespace-nowrap tabular-nums text-muted-foreground')}>
        {day(occurredAt)}
      </Td>
      <Td className={`${CELL} font-medium`}>
        {studentName}
        <UnderName>{list([day(occurredAt), sanction])}</UnderName>
        <UnderName>
          {severity}
          <div className="mt-1">{story}</div>
        </UnderName>
      </Td>
      <Td className={cn(CELL, WIDE_ONLY)}>{severity}</Td>
      <Td className={cn(CELL, WIDE_ONLY, 'max-w-xs text-muted-foreground')}>{story}</Td>
      <Td className={cn(CELL, WIDE_ONLY, 'text-muted-foreground')}>{sanction ?? '—'}</Td>
      <Td className={CELL}>
        <StatusChip domain="incident" value={status}>
          {t(`status.${status}`)}
        </StatusChip>
      </Td>
      {onOpen && (
        <Td className={`${COLUMN} py-0 align-top`}>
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
  const { day, list } = useFormats();
  const about = list([studentName, day(occurredAt)]);
  return (
    <EditMenu
      name={about}
      onEdit={() => onOpen('edit')}
      others={[
        status === 'OPEN' && {
          label: t('resolve'),
          icon: Check,
          onSelect: () => onOpen('resolve'),
        },
      ]}
      onDelete={() => onOpen('delete')}
    />
  );
}
