'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
  cardPath,
  classCardsPath,
  useDownloadPdf,
  useIssueCards,
  type ClassCards,
  type PupilCard,
} from '@/lib/api/bulletins';
import type { GradePeriod } from '@/lib/api/grade-periods';
import { pupilName } from '@/lib/grades/pupil-name';
import { useToast } from '@/lib/ui/use-toast';

import type { IssueQuestion } from './issue-questions';

/** Issuing the report cards of a class for a term, and saving them as files. */
export function useCardActions({
  classId,
  className,
  period,
}: ClassCards & { period: GradePeriod }) {
  const t = useTranslations('reportCards');
  const [question, ask] = useState<IssueQuestion | null>(null);
  const cardsToIssue = useIssueCards();
  const file = useDownloadPdf();
  const toast = useToast();
  const term = `${period.name} ${period.schoolYear}`;

  // Only the outcome of the last action is told.
  const save = (path: string, name: string) => {
    cardsToIssue.reset();
    file.mutate({ path, name });
  };
  const issue = ({ studentIds }: IssueQuestion) => {
    file.reset();
    cardsToIssue.mutate(
      { classId, gradePeriodId: period.id, studentIds },
      {
        onSuccess: ({ issued, reissued }) => {
          const count = issued + reissued;
          toast.success(count === 0 ? t('nothingToIssue') : t('issued', { count }));
        },
        onSettled: () => ask(null),
      },
    );
  };

  return {
    question,
    ask,
    issue,
    isIssuing: cardsToIssue.isPending,
    read: (card: PupilCard) =>
      save(
        cardPath(card.studentId, period.id),
        t(card.generatedAt ? 'fileOf' : 'previewFileOf', { name: pupilName(card), term }),
      ),
    readAll: () =>
      save(classCardsPath(classId, period.id), t('filesOf', { name: className, term })),
    isSaving: file.isPending,
    /** The file being made, by its address: its button turns until it is saved. */
    pathOnItsWay: file.isPending ? file.variables.path : null,
    error: cardsToIssue.error ?? file.error,
  };
}
