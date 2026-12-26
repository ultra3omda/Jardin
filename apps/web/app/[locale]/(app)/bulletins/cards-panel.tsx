'use client';

import { whose } from '@ecole-saas/shared';
import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Refusal } from '@/components/grades/refusal';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { cardPath, classCardsPath, type ClassCards } from '@/lib/api/bulletins';
import type { GradePeriod } from '@/lib/api/grade-periods';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { CardsTable } from './cards-table';
import { useIssueQuestions } from './issue-questions';
import { useCardActions } from './use-card-actions';

interface CardsPanelProps {
  cards: ClassCards;
  /** Shows this pupil only. */
  studentId?: string;
}

/** Where the report cards of a class stand for a term, and what can be done with them. */
export function CardsPanel({ cards, studentId }: CardsPanelProps): JSX.Element {
  const t = useTranslations('reportCards');
  const tClasses = useSchoolTexts('classes');
  const { period, schoolYear } = cards;
  const pupils = cards.pupils.filter((card) => !studentId || card.studentId === studentId);
  if (!period) {
    return (
      <NothingToShow title={t('noTerm', { year: schoolYear })} description={t('noTermHint')} />
    );
  }
  if (pupils.length === 0) {
    return <NothingToShow title={tClasses('noStudent')} description={t('noStudentHint')} />;
  }
  return <Cards cards={{ ...cards, period, pupils }} isWholeClass={!studentId} />;
}

function NothingToShow(text: { title: string; description: string }): JSX.Element {
  return <EmptyState icon={<FileText className="h-8 w-8" aria-hidden="true" />} {...text} />;
}

interface CardsProps {
  cards: ClassCards & { period: GradePeriod };
  isWholeClass: boolean;
}

type ClassActionsProps = Pick<CardsProps, 'cards'> & {
  actions: ReturnType<typeof useCardActions>;
};

/** For the whole class: issue the cards that are missing, the one filled button, and save them all. */
function ClassActions({ cards, actions }: ClassActionsProps): JSX.Element {
  const t = useTranslations('reportCards');
  const { ofMissing } = useIssueQuestions();
  const { classId, className, period, pupils, canIssue } = cards;
  const missingCount = pupils.filter(({ status }) => status === 'READY').length;
  const isReadingAll = actions.pathOnItsWay === classCardsPath(classId, period.id);
  return (
    <div className="flex flex-wrap gap-2">
      {canIssue && (
        <Button disabled={missingCount === 0} onClick={() => actions.ask(ofMissing(missingCount))}>
          {t('issueAll', whose(className))}
        </Button>
      )}
      {pupils.some(({ generatedAt }) => generatedAt !== null) && (
        <Button
          variant="outline"
          loading={isReadingAll}
          disabled={actions.isSaving && !isReadingAll}
          onClick={actions.readAll}
        >
          {t('downloadAll')}
        </Button>
      )}
    </div>
  );
}

function Cards({ cards, isWholeClass }: CardsProps): JSX.Element {
  const { period, pupils, canIssue } = cards;
  const actions = useCardActions(cards);
  const { ofOne } = useIssueQuestions();
  const { question, pathOnItsWay } = actions;

  return (
    <div className="space-y-4">
      {isWholeClass && <ClassActions cards={cards} actions={actions} />}
      <Refusal error={actions.error} />
      <CardsTable
        pupils={pupils}
        canIssue={canIssue}
        isBusy={actions.isSaving}
        isReading={(card) => pathOnItsWay === cardPath(card.studentId, period.id)}
        onRead={actions.read}
        onIssue={(card) => actions.ask(ofOne(card))}
      />
      {question && (
        <ConfirmDialog
          open
          title={question.title}
          description={question.description}
          confirmLabel={question.confirmLabel}
          loading={actions.isIssuing}
          onConfirm={() => actions.issue(question)}
          onCancel={() => actions.ask(null)}
        />
      )}
    </div>
  );
}
