'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { FeeAssignment, FeeAssignmentStatus } from '@/lib/api/fees';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { OwedForCell, PupilCell } from '../_components/fee-cells';
import { FeeBadge, FeeCell, FeeTable } from '../_components/fee-table';
import { ChangeAmountWindow } from './change-amount-window';
import { TakeBackDialog } from './take-back-dialog';

type Action = 'change' | 'takeBack';

const TONES = {
  DUE: 'waiting',
  PARTIAL: 'waiting',
  PAID: 'good',
  CANCELLED: 'over',
} as const satisfies Record<FeeAssignmentStatus, string>;

/** What each pupil owes, and the windows that correct it. */
export function FeeAssignmentRows({ assignments }: { assignments: FeeAssignment[] }) {
  const t = useSchoolTexts('fees');
  const tField = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const [asked, setAsked] = useState<{ action: Action; assignment: FeeAssignment } | null>(null);
  // As the list has it now: a first try may have cancelled its invoice before it failed.
  const current = assignments.find(({ id }) => id === asked?.assignment.id) ?? asked?.assignment;
  const close = () => setAsked(null);
  const columns = [
    { name: tField('student') },
    { name: t('fee') },
    { name: t('owed.total'), isNumber: true },
    { name: t('owed.paid'), isNumber: true },
    { name: t('owed.left'), isNumber: true },
    { name: tField('status') },
    { name: tCommon('actions'), isUntitled: true },
  ];
  return (
    <>
      <FeeTable label={t('owed.title')} columns={columns}>
        {assignments.map((assignment) => (
          <Row
            key={assignment.id}
            assignment={assignment}
            onAct={(action) => setAsked({ action, assignment })}
          />
        ))}
      </FeeTable>
      {current && asked?.action === 'change' && (
        <ChangeAmountWindow assignment={current} onClose={close} />
      )}
      {current && asked?.action === 'takeBack' && (
        <TakeBackDialog
          assignment={current}
          onChangeInstead={() => setAsked({ action: 'change', assignment: current })}
          onClose={close}
        />
      )}
    </>
  );
}

interface RowProps {
  assignment: FeeAssignment;
  onAct: (action: Action) => void;
}

function Row({ assignment, onAct }: RowProps) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const { list, money } = useFormats();
  const { studentName, feeName, schoolYear, status, totalAmount, untrackedAdvance } = assignment;
  const isTakenBack = status === 'CANCELLED';
  const isFree = totalAmount === 0 && !isTakenBack;
  return (
    <tr className="hover:bg-muted/30">
      <PupilCell {...assignment} />
      <OwedForCell what={feeName} schoolYear={schoolYear} />
      <FeeCell isNumber>{money(totalAmount)}</FeeCell>
      <FeeCell isNumber>{money(assignment.paidAmount)}</FeeCell>
      <FeeCell isNumber>
        <p>{money(assignment.balance)}</p>
        {untrackedAdvance > 0 && (
          <p className="text-xs text-muted-foreground">
            {t('owed.advanceOff', { amount: money(untrackedAdvance) })}
          </p>
        )}
      </FeeCell>
      <FeeCell>
        <FeeBadge tone={TONES[status]}>
          {t(isFree ? 'owed.scholarship' : `owed.status.${status}`)}
        </FeeBadge>
      </FeeCell>
      <FeeCell>
        {!isTakenBack && (
          <div className="flex justify-end gap-2">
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
          </div>
        )}
      </FeeCell>
    </tr>
  );
}
