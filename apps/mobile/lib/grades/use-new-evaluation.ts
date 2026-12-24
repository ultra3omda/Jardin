import { changedFields } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { parseDecimal } from '@klasso/ui-mobile';
import type { ClassSummary } from '@/lib/api/classes';
import { createEvaluation, EVALUATIONS_KEYS } from '@/lib/api/evaluations';
import type { GradePeriod } from '@/lib/api/grade-periods';
import { isCalendarDay } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';
import { scoreText } from './marks';
import { dayText, termForNewTest, useSchoolToday } from './school-terms';

const USUAL_SCALE = '20';
const MIN_SCALE = 0.01;
const MAX_SCALE = 1000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What the fields hold, as text. */
interface NewEvaluationValues {
  classId: string;
  subjectId: string;
  gradePeriodId: string;
  title: string;
  date: string;
  maxScore: string;
}

type Problems = Partial<Record<keyof NewEvaluationValues, string>>;

function isScale(text: string): boolean {
  const scale = parseDecimal(text);
  return scale !== null && scale >= MIN_SCALE && scale <= MAX_SCALE;
}

function problemsOf(values: NewEvaluationValues): Problems {
  const dayProblem = ISO_DAY.test(values.date) ? 'fields.noSuchDay' : 'fields.writeDate';
  const limits = { min: scoreText(MIN_SCALE), max: scoreText(MAX_SCALE) };
  const checks: [keyof NewEvaluationValues, boolean, string][] = [
    ['classId', values.classId !== '', i18n.t('fields.needed.class')],
    ['subjectId', values.subjectId !== '', i18n.t('fields.needed.subject')],
    ['gradePeriodId', values.gradePeriodId !== '', i18n.t('fields.needed.term')],
    ['title', values.title.trim() !== '', i18n.t('fields.needed.title')],
    ['date', isCalendarDay(values.date), i18n.t(dayProblem)],
    ['maxScore', isScale(values.maxScore), i18n.t('evaluations.scaleLimits', limits)],
  ];
  return Object.fromEntries(
    checks.filter(([, isRight]) => !isRight).map(([field, , problem]) => [field, problem]),
  );
}

function dateHint(date: string, term: GradePeriod | null): string | undefined {
  const [start, end] = [term?.startDate ?? '', term?.endDate ?? ''].map((day) => day.slice(0, 10));
  if (!term || !isCalendarDay(date) || (date >= start && date <= end)) return undefined;
  return i18n.t('evaluations.outsideTerm', { start: dayText(start), end: dayText(end) });
}

interface NewEvaluationOptions {
  classes: ClassSummary[];
  periods: GradePeriod[];
  onCreated: (evaluationId: string) => void;
}

/** The form of a new evaluation. The term is the one that runs until another one is chosen. */
export function useNewEvaluation({ classes, periods, onCreated }: NewEvaluationOptions) {
  const client = useQueryClient();
  const today = useSchoolToday();
  const [problems, setProblems] = useState<Problems>({});
  const [opened] = useState<NewEvaluationValues>({
    classId: classes.length === 1 ? classes[0].id : '',
    subjectId: '',
    gradePeriodId: '',
    title: '',
    date: today,
    maxScore: USUAL_SCALE,
  });
  const [typed, setTyped] = useState(opened);
  const create = useMutation({
    mutationFn: createEvaluation,
    onSuccess: ({ id }) => {
      void client.invalidateQueries({ queryKey: EVALUATIONS_KEYS.all });
      onCreated(id);
    },
  });

  const schoolYear = classes.find(({ id }) => id === typed.classId)?.schoolYear;
  const termsOfYear = periods.filter((term) => term.schoolYear === schoolYear);
  const openTerms = termsOfYear.filter(({ isClosed }) => !isClosed);
  const chosen = openTerms.find(({ id }) => id === typed.gradePeriodId);
  const term = chosen ?? termForNewTest(termsOfYear, today);
  const values = { ...typed, gradePeriodId: term?.id ?? '' };

  return {
    values,
    problems,
    openTerms,
    dateHint: dateHint(values.date, term),
    change: (part: Partial<NewEvaluationValues>) => setTyped((before) => ({ ...before, ...part })),
    submit: () => {
      const found = problemsOf(values);
      setProblems(found);
      if (Object.keys(found).length > 0) return;
      const maxScore = parseDecimal(values.maxScore) ?? 0;
      create.mutate({ ...values, title: values.title.trim(), maxScore });
    },
    isUnsaved: !create.isSuccess && changedFields(opened, typed).length > 0,
    isSaving: create.isPending,
    refusal: create.error?.message,
  };
}
