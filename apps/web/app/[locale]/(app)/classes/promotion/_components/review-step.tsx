import type { PromotionInput, PromotionPlanRow, PromotionPreview } from '@/lib/api/class-promotion';
import type { SchoolClass } from '@/lib/api/classes';
import { countStudents } from '@/lib/school/count-students';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { LeftBehind } from './left-behind';
import { PupilsApartList } from './pupils-apart';
import { StepCard } from './step-card';
import { LEAVES } from './targets';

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
  const terms = useSchoolTerms();
  const { plan, total, leftBehind } = preview;
  const hasMissingTarget = plan.some((row) => row.isTargetMissing);

  return (
    <StepCard
      title={`Vérification du passage de ${choice.fromYear} à ${choice.toYear}`}
      takesFocus={takesFocus}
      onBack={onBack}
      next={{
        label: isPending ? 'Passage en cours…' : 'Confirmer le passage',
        onClick: onConfirm,
        disabled: isPending || total === 0 || hasMissingTarget,
      }}
      error={error}
    >
      <PlanTable plan={plan} toYear={choice.toYear} />
      <PupilsApartList targets={targets} exceptions={choice.exceptions} />
      <p className="text-sm">
        {total === 0
          ? `Aucun ${terms.student.toLowerCase()} ne change de classe : revenez à la correspondance.`
          : `${countStudents(total, terms)} ${total > 1 ? 'changent' : 'change'} de classe ou ${total > 1 ? 'quittent' : 'quitte'} l’école.`}
      </p>
      <LeftBehind pupils={leftBehind} toYear={choice.toYear} />
    </StepCard>
  );
}

const CELL = 'px-4 py-2.5 text-start';

function PlanTable({ plan, toYear }: { plan: readonly PromotionPlanRow[]; toYear: string }) {
  const terms = useSchoolTerms();
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-muted-foreground">
          <tr>
            {['Classe de départ', terms.students, 'Classe d’arrivée'].map((column) => (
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
  if (row.isTargetMissing) {
    return (
      <span className="text-destructive">
        La classe choisie n’existe pas en {toYear}. Choisissez-en une autre.
      </span>
    );
  }
  if (row.action === 'SKIP') return <span className="text-muted-foreground">Ignorée</span>;
  return <>{row.action === 'GRADUATE' ? LEAVES : row.toClassName}</>;
}
