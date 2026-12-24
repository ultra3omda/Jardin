'use client';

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

import { issuedText, type IssueQuestion } from './issue-questions';

/** Issuing the report cards of a class for a term, and saving them as files. */
export function useCardActions({
  classId,
  className,
  period,
}: ClassCards & { period: GradePeriod }) {
  const [question, ask] = useState<IssueQuestion | null>(null);
  const cardsToIssue = useIssueCards();
  const file = useDownloadPdf();
  const toast = useToast();

  // Only the outcome of the last action is told.
  const save = (path: string, name: string) => {
    cardsToIssue.reset();
    file.mutate({ path, name: `${name} - ${period.name} ${period.schoolYear}` });
  };
  const issue = ({ studentIds }: IssueQuestion) => {
    file.reset();
    cardsToIssue.mutate(
      { classId, gradePeriodId: period.id, studentIds },
      {
        onSuccess: ({ issued, reissued }) => toast.success(issuedText(issued + reissued)),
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
        `${card.generatedAt ? 'Bulletin' : 'Aperçu'} ${pupilName(card)}`,
      ),
    readAll: () => save(classCardsPath(classId, period.id), `Bulletins ${className}`),
    isSaving: file.isPending,
    error: cardsToIssue.error ?? file.error,
  };
}
