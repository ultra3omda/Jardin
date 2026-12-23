'use client';

import { ClipboardList } from 'lucide-react';
import { useState } from 'react';

import { FormField } from '@/components/crud/form-page';
import { OptionsByYear } from '@/components/grades/options-by-year';
import { SelectBox } from '@/components/grades/select-box';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link } from '@/i18n/routing';
import { useGradeSheet, type GradeSheet } from '@/lib/api/evaluations';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { NewEvaluationDialog } from '../../../evaluations/new-evaluation-dialog';
import { EvaluationCard } from './evaluation-card';
import { notSaved, useUnsavedMarks } from './unsaved-marks';

/** What to open: by default the term that runs, and its latest evaluation. */
interface Choice {
  periodId?: string;
  evaluationId?: string;
}

/** The marks of a class, one term at a time. */
export function GradesClient({ classId, ...asked }: Choice & { classId: string }): JSX.Element {
  const [chosen, setChosen] = useState<Choice>(asked);
  const sheet = useGradeSheet(classId, chosen.periodId);

  if (!sheet.data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Notes" />
        {sheet.isError ? (
          <ErrorRetry
            message="Impossible de charger les notes de cette classe."
            onRetry={() => {
              // The term of an old link may no longer exist.
              setChosen({});
              sheet.refetch();
            }}
          />
        ) : (
          <TableSkeleton rows={6} cols={2} />
        )}
      </div>
    );
  }
  return (
    <Sheet
      key={sheet.data.period?.id}
      sheet={sheet.data}
      evaluationId={chosen.evaluationId}
      onChoose={(choice) => setChosen({ ...chosen, ...choice })}
    />
  );
}

interface SheetProps {
  sheet: GradeSheet;
  evaluationId?: string;
  onChoose: (choice: Choice) => void;
}

function Sheet({ sheet, evaluationId, onChoose }: SheetProps): JSX.Element {
  const { classId, className, schoolYear, period, canEdit } = sheet;
  const [isCreating, setIsCreating] = useState(false);
  const unsaved = useUnsavedMarks();

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Notes — ${className}`}
        description={`Année ${schoolYear}`}
        actions={
          canEdit && (
            <Button variant="accent" onClick={() => setIsCreating(true)}>
              + Nouvelle évaluation
            </Button>
          )
        }
      />
      <TermChoice sheet={sheet} hasUnsavedMarks={unsaved.hasAny} onChoose={onChoose} />
      {period && !canEdit && <ReadOnlyNotice isClosed={period.isClosed} />}
      {period && <Evaluations sheet={sheet} evaluationId={evaluationId} unsaved={unsaved} />}
      {unsaved.problemCount > 0 && (
        <p
          role="status"
          className="sticky bottom-4 rounded-lg border border-destructive/30 bg-white px-4 py-3 text-sm font-medium text-destructive shadow-md"
        >
          {notSaved(unsaved.problemCount)}
        </p>
      )}
      {isCreating && period && (
        <NewEvaluationDialog
          schoolClass={{ id: classId, name: className, schoolYear }}
          preset={{ gradePeriodId: period.id }}
          onCreated={({ id, gradePeriodId }) => {
            // Going to another term would lose the marks being typed in this one.
            if (gradePeriodId === period.id) onChoose({ evaluationId: id });
            else if (!unsaved.hasAny) onChoose({ periodId: gradePeriodId, evaluationId: id });
          }}
          onClose={() => setIsCreating(false)}
        />
      )}
    </div>
  );
}

function ReadOnlyNotice({ isClosed }: { isClosed: boolean }): JSX.Element {
  return (
    <p className="rounded-lg border border-ambre-200 bg-ambre-50 px-4 py-3 text-sm text-ambre-700">
      {isClosed
        ? 'Cette période est clôturée : ses notes ne sont plus modifiables. La direction peut la rouvrir dans Paramètres, Périodes.'
        : 'Vous pouvez lire ces notes, sans les modifier.'}
    </p>
  );
}

function TermChoice({
  sheet: { periods, period, schoolYear },
  hasUnsavedMarks,
  onChoose,
}: Pick<SheetProps, 'sheet' | 'onChoose'> & { hasUnsavedMarks: boolean }): JSX.Element {
  const isDirection = useAuthStore((s) => s.user?.role) === 'SCHOOL_ADMIN';
  /** The term asked for while marks are not saved: leaving would lose them. */
  const [asked, setAsked] = useState<string | null>(null);

  if (!period) {
    return (
      <p className="rounded-lg border border-ambre-200 bg-ambre-50 px-4 py-3 text-sm text-ambre-700">
        Aucune période n&apos;existe pour {schoolYear}, et chaque évaluation en a besoin d&apos;une.{' '}
        {isDirection ? (
          <Link href="/settings/grade-periods" className="font-medium underline">
            Créer les périodes
          </Link>
        ) : (
          'La direction les crée dans Paramètres, Périodes.'
        )}
      </p>
    );
  }
  return (
    <div className="max-w-xs">
      <FormField label="Période">
        <SelectBox
          value={period.id}
          onChange={({ target }) =>
            hasUnsavedMarks ? setAsked(target.value) : onChoose({ periodId: target.value })
          }
        >
          <OptionsByYear items={periods} />
        </SelectBox>
      </FormField>
      <ConfirmDialog
        open={asked !== null}
        title="Changer de période ?"
        description="Des notes ne sont pas encore enregistrées : elles seront perdues."
        confirmLabel="Changer de période"
        cancelLabel="Rester ici"
        destructive
        onConfirm={() => asked && onChoose({ periodId: asked })}
        onCancel={() => setAsked(null)}
      />
    </div>
  );
}

function Evaluations({
  sheet: { classId, pupils, evaluations, canEdit },
  evaluationId,
  unsaved,
}: Pick<SheetProps, 'sheet' | 'evaluationId'> & {
  unsaved: ReturnType<typeof useUnsavedMarks>;
}): JSX.Element {
  const latestFirst = [...evaluations].reverse();
  // Chosen once: an evaluation added by a colleague must not fold the one being filled in.
  const [firstOpen] = useState(
    () => evaluations.find(({ id }) => id === evaluationId)?.id ?? latestFirst[0]?.id,
  );
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const isOpen = (id: string) => toggled[id] ?? (id === firstOpen || id === evaluationId);

  if (evaluations.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList className="h-8 w-8" aria-hidden="true" />}
        title="Aucune évaluation dans cette période"
        description={canEdit ? 'Créez-en une pour saisir ses notes.' : undefined}
      />
    );
  }
  return (
    <div className="space-y-4">
      {latestFirst.map((evaluation) => (
        <EvaluationCard
          key={evaluation.id}
          classId={classId}
          evaluation={evaluation}
          pupils={pupils}
          canEdit={canEdit}
          isOpen={isOpen(evaluation.id)}
          onToggle={() => setToggled({ ...toggled, [evaluation.id]: !isOpen(evaluation.id) })}
          problemCount={unsaved.problemsIn(evaluation.id)}
          onState={unsaved.onState}
        />
      ))}
    </div>
  );
}
