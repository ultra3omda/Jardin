import { useTranslation } from 'react-i18next';

import { Card, StatusChip, Text } from '@klasso/ui-mobile';
import type { Evaluation } from '@/lib/api/evaluations';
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

  return (
    <Card
      onPress={onOpen}
      accessibilityLabel={t(`evaluations.${opening}`, { title, class: className })}
      style={{ marginBottom: 12 }}
    >
      <Text variant="cardTitle">{title}</Text>
      <Text variant="hint" tone="muted">
        {className} · {subjectName} · {t('evaluations.outOf', { scale: scoreText(maxScore) })}
      </Text>
      <Text variant="hint" tone="muted">
        {term} · {dayText(date)} · {t('marks.count', { count: gradeCount })}
      </Text>
      {/* Marks typed on this phone and not sent yet: to watch, until they are saved. */}
      {hasUnsaved ? (
        <StatusChip role="caution" label={t('marks.notSaved')} style={{ marginTop: 8 }} />
      ) : null}
    </Card>
  );
}
