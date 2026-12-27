'use client';

import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import { StatusIcon } from '@/components/ui/status-icon';
import type { PromotionInput, PromotionPlanRow, PromotionPreview } from '@/lib/api/class-promotion';
import type { SchoolClass } from '@/lib/api/classes';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { LeftBehind } from './left-behind';
import { PupilsApartList } from './pupils-apart';
import { StepCard } from './step-card';

interface Props {
  choice: PromotionInput;
  preview: PromotionPreview;
  targets: readonly SchoolClass[];
  takesFocus: boolean;
  isPending: boolean;
  error?: string;
  onBack: () => void;
  onConfirm: () => void;
}

/** What would happen, as the server sees it, before anybody moves. */
export function ReviewStep(props: Props) {
  const { choice, preview, targets, takesFocus, isPending, error, onBack, onConfirm } = props;
  const t = useSchoolTexts('promotion');
  const { plan, total, leftBehind } = preview;
  const hasMissingTarget = plan.some((row) => row.isTargetMissing);

  return (
    <StepCard
      title={t('reviewTitle', { from: choice.fromYear, to: choice.toYear })}
      takesFocus={takesFocus}
      onBack={onBack}
      next={{
        label: t('confirm'),
        onClick: onConfirm,
        disabled: total === 0 || hasMissingTarget,
        isRunning: isPending,
      }}
      error={error}
    >
      <PlanTable plan={plan} toYear={choice.toYear} />
      <PupilsApartList targets={targets} exceptions={choice.exceptions} />
      <p className="text-base text-foreground">
        {total === 0 ? t('nobodyMoves') : t('willMove', { count: total })}
      </p>
      <LeftBehind pupils={leftBehind} toYear={choice.toYear} />
    </StepCard>
  );
}

function PlanTable({ plan, toYear }: { plan: readonly PromotionPlanRow[]; toYear: string }) {
  const t = useSchoolTexts('promotion');
  const tField = useSchoolTexts('fields');
  return (
    <Table label={t('title')}>
      <TableHead>
        <Th>{t('from')}</Th>
        <Th isNumber>{tField('students')}</Th>
        <Th>{t('to')}</Th>
      </TableHead>
      <TableBody>
        {plan.map((row) => (
          <Tr key={row.fromClassId}>
            <th
              scope="row"
              className="h-11 border-t border-hairline px-4 text-start font-medium text-foreground"
            >
              {row.fromClassName}
            </th>
            <Td isNumber>{row.studentCount}</Td>
            <Td className="py-2">
              <Arrival row={row} toYear={toYear} />
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}

function Arrival({ row, toYear }: { row: PromotionPlanRow; toYear: string }) {
  const t = useSchoolTexts('promotion');
  if (row.isTargetMissing) {
    return (
      <span className="inline-flex items-start gap-1.5 font-medium text-negative">
        <StatusIcon role="negative" className="mt-0.5 h-4 w-4 shrink-0" />
        {t('missingTarget', { year: toYear })}
      </span>
    );
  }
  if (row.action === 'SKIP') {
    return <StatusChip role="neutral">{t('ignored')}</StatusChip>;
  }
  return <>{row.action === 'GRADUATE' ? t('leaves') : row.toClassName}</>;
}
