import { useTranslation } from 'react-i18next';
import { Pressable, Text } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import type { Evaluation } from '@/lib/api/evaluations';
import { PROBLEM_TEXT } from '@/lib/grades/grade-tone';
import { useMarkDrafts } from '@/lib/grades/mark-drafts';
import { scoreText } from '@/lib/grades/marks';
import { dayText } from '@/lib/grades/school-terms';

interface EvaluationCardProps {
  evaluation: Evaluation;
  onOpen: () => void;
}

/** One evaluation of the list; opens its marks. */
export function EvaluationCard({ evaluation, onOpen }: EvaluationCardProps) {
  const { t } = useTranslation();
  const { id, title, className, subjectName, maxScore, gradePeriodName, date } = evaluation;
  const { isPeriodClosed, gradeCount } = evaluation;
  const hasUnsaved = useMarkDrafts(({ drafts }) => Object.keys(drafts[id] ?? {}).length > 0);
  const term = isPeriodClosed
    ? t('evaluations.closedTerm', { term: gradePeriodName })
    : gradePeriodName;
  const opening = isPeriodClosed ? 'seeMarks' : 'enterMarks';
  const details = { fontSize: 12, color: colors.ink[500], marginTop: 3 } as const;

  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={t(`evaluations.${opening}`, { title, class: className })}
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{title}</Text>
      <Text style={details}>
        {className} · {subjectName} · {t('evaluations.outOf', { scale: scoreText(maxScore) })}
      </Text>
      <Text style={details}>
        {term} · {dayText(date)} · {t('marks.count', { count: gradeCount })}
      </Text>
      {hasUnsaved ? (
        <Text style={{ ...details, fontWeight: '700', color: PROBLEM_TEXT }}>
          {t('marks.notSaved')}
        </Text>
      ) : null}
    </Pressable>
  );
}
