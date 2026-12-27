'use client';

import { Pencil, Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { WIDE_ONLY } from '@/components/ui/data-table';
import { RowMenu } from '@/components/ui/row-menu';
import { StatusChip } from '@/components/ui/status-chip';
import type { FeeAssignment } from '@/lib/api/fees';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { OwedForCell, PupilCell, YearInText } from '../_components/fee-cells';
import type { Correction } from './fee-window';

interface Props {
  assignments: FeeAssignment[];
  /** Asks for the window that corrects a line. */
  onAct: (asked: Correction) => void;
}

/** What each pupil owes, and the menu that corrects it. */
export function FeeAssignmentRows({ assignments, onAct }: Props) {
  const t = useSchoolTexts('fees');
  const tField = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const columns = [
    { name: tField('student') },
    { name: t('fee'), className: WIDE_ONLY },
    { name: t('owed.total'), isNumber: true, className: WIDE_ONLY },
    { name: t('owed.left'), isNumber: true },
    { name: tField('status'), className: WIDE_ONLY },
    { name: tCommon('actions'), isActions: true },
  ];
  return (
    <DataTable label={t('owed.title')} columns={columns}>
      {assignments.map((assignment) => (
        <Row
          key={assignment.id}
          assignment={assignment}
          onAct={(action) => onAct({ action, assignment })}
        />
      ))}
    </DataTable>
  );
}

type LeftProps = Pick<FeeAssignment, 'balance' | 'paidAmount' | 'untrackedAdvance'>;

/** What is left to pay and, when it is less than the total, why. */
function LeftCell({ balance, paidAmount, untrackedAdvance }: LeftProps) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const reasons = [
    paidAmount > 0 && tCommon('labelled', { label: t('owed.paid'), value: money(paidAmount) }),
    untrackedAdvance > 0 && t('owed.advanceOff', { amount: money(untrackedAdvance) }),
  ].filter((reason) => reason !== false);
  return (
    <DataCell isNumber>
      <p className="font-medium text-foreground">{money(balance)}</p>
      {reasons.map((reason) => (
        <p key={reason} className="whitespace-normal text-muted-foreground">
          {reason}
        </p>
      ))}
    </DataCell>
  );
}

interface RowProps {
  assignment: FeeAssignment;
  onAct: (action: Correction['action']) => void;
}

function Row({ assignment, onAct }: RowProps) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const { list, money } = useFormats();
  const { studentName, feeName, schoolYear, status, totalAmount, balance } = assignment;
  const isTakenBack = status === 'CANCELLED';
  const isFree = totalAmount === 0 && !isTakenBack;
  const state = (
    <StatusChip domain="feeAssignment" value={status}>
      {t(isFree ? 'owed.scholarship' : `owed.status.${status}`)}
    </StatusChip>
  );
  return (
    <DataRow>
      <PupilCell
        {...assignment}
        under={
          <>
            {feeName} <YearInText year={schoolYear} />
            {balance < totalAmount && (
              <span className="block">
                {tCommon('labelled', { label: t('owed.total'), value: money(totalAmount) })}
              </span>
            )}
            <span className="mt-1 block">{state}</span>
          </>
        }
      />
      <OwedForCell what={feeName} schoolYear={schoolYear} />
      <DataCell isNumber className={WIDE_ONLY}>
        {money(totalAmount)}
      </DataCell>
      <LeftCell {...assignment} />
      <DataCell className={WIDE_ONLY}>{state}</DataCell>
      <DataCell className="py-1.5 text-end">
        {!isTakenBack && (
          <RowMenu
            name={list([studentName, feeName])}
            actions={[
              { label: t('change.action'), icon: Pencil, onSelect: () => onAct('change') },
              {
                label: t('takeBack.action'),
                icon: Undo2,
                onSelect: () => onAct('takeBack'),
                isDestructive: true,
              },
            ]}
          />
        )}
      </DataCell>
    </DataRow>
  );
}
