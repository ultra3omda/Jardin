'use client';

import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Refusal } from '@/components/grades/refusal';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import type { ClassCards } from '@/lib/api/bulletins';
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

function Cards({ cards, isWholeClass }: CardsProps): JSX.Element {
  const t = useTranslations('reportCards');
  const { pupils, canIssue } = cards;
  const actions = useCardActions(cards);
  const { ofMissing, ofOne } = useIssueQuestions();
  const { question } = actions;
  const missingCount = pupils.filter(({ status }) => status === 'READY').length;

  return (
    <div className="space-y-4">
      {isWholeClass && (
        <div className="flex flex-wrap gap-2">
          {canIssue && (
            <Button
              variant="accent"
              disabled={missingCount === 0}
              onClick={() => actions.ask(ofMissing(missingCount))}
            >
              {t('issueAll')}
            </Button>
          )}
          {pupils.some(({ generatedAt }) => generatedAt !== null) && (
            <Button variant="outline" disabled={actions.isSaving} onClick={actions.readAll}>
              {t('downloadAll')}
            </Button>
          )}
        </div>
      )}
      <Refusal error={actions.error} />
      <CardsTable
        pupils={pupils}
        canIssue={canIssue}
        isBusy={actions.isSaving}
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
