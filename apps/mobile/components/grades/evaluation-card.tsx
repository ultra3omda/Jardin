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
  const { id, title, className, subjectName, maxScore, gradePeriodName, date } = evaluation;
  const { isPeriodClosed, gradeCount } = evaluation;
  const hasUnsaved = useMarkDrafts(({ drafts }) => Object.keys(drafts[id] ?? {}).length > 0);
  const term = isPeriodClosed ? `${gradePeriodName} (clôturé)` : gradePeriodName;
  const details = { fontSize: 12, color: colors.ink[500], marginTop: 3 } as const;

  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${isPeriodClosed ? 'Voir' : 'Saisir'} les notes de ${title}, ${className}`}
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{title}</Text>
      <Text style={details}>
        {className} · {subjectName} · sur {scoreText(maxScore)}
      </Text>
      <Text style={details}>
        {term} · {dayText(date)} · {gradeCount} note{gradeCount > 1 ? 's' : ''}
      </Text>
      {hasUnsaved ? (
        <Text style={{ ...details, fontWeight: '700', color: PROBLEM_TEXT }}>
          Notes non enregistrées
        </Text>
      ) : null}
    </Pressable>
  );
}
