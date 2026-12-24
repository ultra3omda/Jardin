'use client';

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
        label: t(isPending ? 'confirming' : 'confirm'),
        onClick: onConfirm,
        disabled: isPending || total === 0 || hasMissingTarget,
      }}
      error={error}
    >
      <PlanTable plan={plan} toYear={choice.toYear} />
      <PupilsApartList targets={targets} exceptions={choice.exceptions} />
      <p className="text-sm">{total === 0 ? t('nobodyMoves') : t('willMove', { count: total })}</p>
      <LeftBehind pupils={leftBehind} toYear={choice.toYear} />
    </StepCard>
  );
}

const CELL = 'px-4 py-2.5 text-start';

function PlanTable({ plan, toYear }: { plan: readonly PromotionPlanRow[]; toYear: string }) {
  const t = useSchoolTexts('promotion');
  const tField = useSchoolTexts('fields');
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-muted-foreground">
          <tr>
            {[t('from'), tField('students'), t('to')].map((column) => (
              <th key={column} scope="col" className={`${CELL} font-medium`}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {plan.map((row) => (
            <tr key={row.fromClassId} className="border-t">
              <th scope="row" className={`${CELL} font-medium`}>
                {row.fromClassName}
              </th>
              <td className={`${CELL} tabular-nums`}>{row.studentCount}</td>
              <td className={CELL}>
                <Arrival row={row} toYear={toYear} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Arrival({ row, toYear }: { row: PromotionPlanRow; toYear: string }) {
  const t = useSchoolTexts('promotion');
  if (row.isTargetMissing) {
    return <span className="text-destructive">{t('missingTarget', { year: toYear })}</span>;
  }
  if (row.action === 'SKIP') {
    return <span className="text-muted-foreground">{t('ignored')}</span>;
  }
  return <>{row.action === 'GRADUATE' ? t('leaves') : row.toClassName}</>;
}
