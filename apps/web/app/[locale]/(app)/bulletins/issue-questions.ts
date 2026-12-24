'use client';

import { whose } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import type { PupilCard } from '@/lib/api/bulletins';
import { pupilName } from '@/lib/grades/pupil-name';
import { useFormats } from '@/lib/i18n/use-formats';

/** What is asked before a report card is issued: from then on, a family reads it. */
export interface IssueQuestion {
  title: string;
  description: string;
  confirmLabel: string;
  /** The pupils it is about; every missing card of the class without it. */
  studentIds?: string[];
}

export function useIssueQuestions() {
  const t = useTranslations('reportCards');
  const { average } = useFormats();

  const ofMissing = (count: number): IssueQuestion => ({
    title: t('missingQuestion', { count }),
    description: t('missingText', { count }),
    confirmLabel: t('issue'),
  });

  const ofOne = (card: PupilCard): IssueQuestion => {
    const name = pupilName(card);
    const studentIds = [card.studentId];
    if (!card.generatedAt) {
      return {
        title: t('issueQuestion', whose(name)),
        description: t('issueText'),
        confirmLabel: t('issue'),
        studentIds,
      };
    }
    return {
      title: t('replaceQuestion', whose(name)),
      description: t('replaceText', {
        issued: average(card.issuedAverage),
        current: average(card.average),
      }),
      confirmLabel: t('replace'),
      studentIds,
    };
  };

  return { ofMissing, ofOne };
}
