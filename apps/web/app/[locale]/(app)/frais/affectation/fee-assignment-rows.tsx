'use client';

import { useTranslations } from 'next-intl';

import { StateBadge, type StateTone } from '@/components/billing/state-badge';
import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { Button } from '@/components/ui/button';
import type { FeeAssignment, FeeAssignmentStatus } from '@/lib/api/fees';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { FeeActions, OwedForCell, PupilCell } from '../_components/fee-cells';
import type { Correction } from './fee-window';

const TONES: Record<FeeAssignmentStatus, StateTone> = {
  DUE: 'waiting',
  PARTIAL: 'partly',
  PAID: 'paid',
  CANCELLED: 'over',
};

interface Props {
  assignments: FeeAssignment[];
  /** Asks for the window that corrects a line. */
  onAct: (asked: Correction) => void;
}

/** What each pupil owes, and the buttons that correct it. */
export function FeeAssignmentRows({ assignments, onAct }: Props) {
  const t = useSchoolTexts('fees');
  const tField = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const columns = [
    { name: tField('student') },
    { name: t('fee') },
    { name: t('owed.total'), isNumber: true },
    { name: t('owed.left'), isNumber: true },
    { name: tField('status') },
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
      <p className="font-medium">{money(balance)}</p>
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
  const { studentName, feeName, schoolYear, status, totalAmount } = assignment;
  const isTakenBack = status === 'CANCELLED';
  const isFree = totalAmount === 0 && !isTakenBack;
  return (
    <DataRow>
      <PupilCell {...assignment} />
      <OwedForCell what={feeName} schoolYear={schoolYear} />
      <DataCell isNumber>{money(totalAmount)}</DataCell>
      <LeftCell {...assignment} />
      <DataCell>
        <StateBadge tone={TONES[status]}>
          {t(isFree ? 'owed.scholarship' : `owed.status.${status}`)}
        </StateBadge>
      </DataCell>
      <DataCell>
        {!isTakenBack && (
          <FeeActions areLong>
            {(['change', 'takeBack'] as const).map((action) => (
              <Button
                key={action}
                variant="outline"
                size="sm"
                aria-label={tCommon('labelled', {
                  label: t(`${action}.action`),
                  value: list([studentName, feeName]),
                })}
                onClick={() => onAct(action)}
              >
                {t(`${action}.action`)}
              </Button>
            ))}
          </FeeActions>
        )}
      </DataCell>
    </DataRow>
  );
}
