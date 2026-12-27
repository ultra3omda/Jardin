import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@klasso/ui-mobile';
import { CardActions } from '@/components/ui/card-actions';
import { EntryCard } from '@/components/ui/entry-card';
import type { Subject } from '@/lib/api/subjects';
import { scoreText } from '@/lib/grades/marks';

interface SubjectCardProps {
  subject: Subject;
  onEdit: () => void;
  onRemove: () => void;
}

/** A subject and its weight. The emoji is what the school typed: it is shown as it was written. */
export function SubjectCard({ subject, onEdit, onRemove }: SubjectCardProps) {
  const { t } = useTranslation();
  const { name, emoji, coefficient, isUsed } = subject;
  return (
    <EntryCard>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 }}>
        {emoji ? <Text aria-hidden>{emoji}</Text> : null}
        <Text variant="cardTitle" style={{ flex: 1 }}>
          {name}
        </Text>
        <Text variant="hint" tone="muted">
          {t('marks.coefficient', { value: scoreText(coefficient) })}
        </Text>
      </View>
      <CardActions
        of={name}
        onEdit={onEdit}
        onRemove={onRemove}
        removeLabel={isUsed ? t('common.archive') : t('common.delete')}
      />
    </EntryCard>
  );
}
