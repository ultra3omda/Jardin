'use client';

import { whose } from '@ecole-saas/shared';
import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FormField } from '@/components/crud/form-page';
import { OptionsByYear } from '@/components/grades/options-by-year';
import { SelectBox } from '@/components/grades/select-box';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link } from '@/i18n/routing';
import { useGradeSheet, type GradeSheet } from '@/lib/api/evaluations';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useLastKnown } from '@/lib/grades/use-last-known';

import { NewEvaluationDialog } from '../../../evaluations/new-evaluation-dialog';
import { EvaluationCard } from './evaluation-card';
import { useUnsavedMarks } from './unsaved-marks';

/** What to open: by default the term that runs, and its latest evaluation. */
interface Choice {
  periodId?: string;
  evaluationId?: string;
}

/** The marks of a class, one term at a time. */
export function GradesClient({ classId, ...asked }: Choice & { classId: string }): JSX.Element {
  const t = useTranslations('marks');
  const [chosen, setChosen] = useState<Choice>(asked);
  const { data: sheet, isError, refetch } = useGradeSheet(classId, chosen.periodId);
  // The heading and the list of terms stay in place while another term is read.
  const heading = useLastKnown(sheet);
  const unsaved = useUnsavedMarks();
  const [isCreating, setIsCreating] = useState(false);
  const choose = (choice: Choice) => setChosen({ ...chosen, ...choice });
  const canCreate = Boolean(sheet?.canEdit);
  // A term without any test invites to create the first one itself: the button of the head steps back.
  const isInvited = canCreate && Boolean(sheet?.period) && sheet?.evaluations.length === 0;
  const retry = () => {
    // The term of an old link may no longer exist.
    if (!heading) setChosen({});
    refetch();
  };

  return (
    <div className="space-y-6">
      <SheetHeading
        sheet={heading}
        create={canCreate ? { isOpen: isCreating, isQuiet: isInvited, open: setIsCreating } : null}
        {...{ unsaved, choose }}
      />
      {heading && (
        <TermChoice
          sheet={heading}
          chosenId={chosen.periodId}
          hasUnsavedMarks={unsaved.hasAny}
          onChoose={choose}
        />
      )}
      {sheet?.period ? (
        <Evaluations
          key={sheet.period.id}
          sheet={sheet}
          evaluationId={chosen.evaluationId}
          unsaved={unsaved}
          onCreate={() => setIsCreating(true)}
        />
      ) : isError ? (
        <ErrorRetry message={t('classNotLoaded')} onRetry={retry} />
      ) : (
        !sheet && <TableSkeleton rows={6} cols={2} />
      )}
      {unsaved.problemCount > 0 && <NotSavedLine count={unsaved.problemCount} />}
    </div>
  );
}

/** Stays at the bottom of the screen while marks are not on record, wherever the sheet is read. */
function NotSavedLine({ count }: { count: number }): JSX.Element {
  const t = useTranslations('marks');
  return (
    <p
      role="status"
      className="sticky bottom-4 flex items-center gap-3 rounded-lg border border-negative bg-card px-4 py-3 text-sm font-medium text-negative shadow-floating"
    >
      <TriangleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
      {t('notSavedCount', { count })}
    </p>
  );
}

type UnsavedMarks = ReturnType<typeof useUnsavedMarks>;

interface SheetHeadingProps {
  sheet?: GradeSheet;
  /** The window that creates a test, for those who may; quiet when the page already invites to it. */
  create: { isOpen: boolean; isQuiet: boolean; open: (isOpen: boolean) => void } | null;
  unsaved: UnsavedMarks;
  choose: (choice: Choice) => void;
}

function SheetHeading({ sheet, create, unsaved, choose }: SheetHeadingProps): JSX.Element {
  const t = useTranslations('marks');
  const tClasses = useTranslations('classes');
  const tEvaluations = useTranslations('evaluations');
  if (!sheet) return <PageHeader title={t('title')} />;
  const { classId, className, schoolYear, period } = sheet;

  return (
    <>
      <PageHeader
        title={t('of', whose(className))}
        description={tClasses('ofYear', { year: schoolYear })}
        actions={
          create && (
            <Button
              variant={create.isQuiet ? 'outline' : 'default'}
              onClick={() => create.open(true)}
            >
              {tEvaluations('new')}
            </Button>
          )
        }
      />
      {create?.isOpen && (
        <NewEvaluationDialog
          schoolClass={{ id: classId, name: className, schoolYear }}
          preset={{ gradePeriodId: period?.id }}
          onCreated={({ id, gradePeriodId }) => {
            // Going to another term would lose the marks being typed in this one.
            if (gradePeriodId === period?.id) choose({ evaluationId: id });
            else if (!unsaved.hasAny) choose({ periodId: gradePeriodId, evaluationId: id });
          }}
          onClose={() => create.open(false)}
        />
      )}
    </>
  );
}

function ReadOnlyNotice({ isClosed }: { isClosed?: boolean }): JSX.Element {
  const t = useTranslations('marks');
  // Said with the page, not while it is used: it is not read out as news.
  return (
    <Notice role={isClosed ? 'caution' : 'info'} announce={false}>
      {t(isClosed ? 'closedTerm' : 'readOnly')}
    </Notice>
  );
}

interface TermChoiceProps {
  sheet: GradeSheet;
  /** The term asked for, which may still be on its way. */
  chosenId?: string;
  hasUnsavedMarks: boolean;
  onChoose: (choice: Choice) => void;
}

function TermChoice({
  sheet: { periods, period, schoolYear },
  chosenId,
  hasUnsavedMarks,
  onChoose,
}: TermChoiceProps): JSX.Element {
  const t = useTranslations('marks');
  const tCommon = useTranslations('common');
  const tField = useTranslations('fields');
  /** The term asked for while marks are not saved: leaving would lose them. */
  const [asked, setAsked] = useState<string | null>(null);

  if (!period) return <NoTerm schoolYear={schoolYear} />;
  return (
    <div className="sm:max-w-xs">
      <FormField label={tField('term')}>
        <SelectBox
          value={chosenId ?? period.id}
          onChange={({ target }) =>
            hasUnsavedMarks ? setAsked(target.value) : onChoose({ periodId: target.value })
          }
        >
          <OptionsByYear items={periods} />
        </SelectBox>
      </FormField>
      <ConfirmDialog
        open={asked !== null}
        title={t('changeTermQuestion')}
        description={t('changeTermText')}
        confirmLabel={t('changeTerm')}
        cancelLabel={tCommon('stay')}
        destructive
        onConfirm={() => {
          if (asked) onChoose({ periodId: asked });
          setAsked(null);
        }}
        onCancel={() => setAsked(null)}
      />
    </div>
  );
}

function NoTerm({ schoolYear }: { schoolYear: string }): JSX.Element {
  const t = useTranslations('marks');
  const isDirection = useAuthStore((s) => s.user?.role) === 'SCHOOL_ADMIN';
  return (
    <Notice role="caution" announce={false}>
      {t('noTermInYear', { year: schoolYear })}{' '}
      {isDirection ? (
        <Link href="/settings/grade-periods" className="font-semibold underline underline-offset-4">
          {t('createTerms')}
        </Link>
      ) : (
        t('termsByDirection')
      )}
    </Notice>
  );
}

interface EvaluationsProps {
  sheet: GradeSheet;
  /** The one to open, besides the latest. */
  evaluationId?: string;
  unsaved: UnsavedMarks;
  /** Opens the window that creates a test. */
  onCreate: () => void;
}

function Evaluations({
  sheet: { classId, period, pupils, evaluations, canEdit },
  evaluationId,
  unsaved,
  onCreate,
}: EvaluationsProps): JSX.Element {
  const t = useTranslations('evaluations');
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
        illustration="aucune-note"
        title={t('noneInTerm')}
        description={canEdit ? t('createOne') : undefined}
        action={canEdit ? { label: t('create'), onClick: onCreate } : undefined}
      />
    );
  }
  return (
    <div className="space-y-4">
      {!canEdit && <ReadOnlyNotice isClosed={period?.isClosed} />}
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
