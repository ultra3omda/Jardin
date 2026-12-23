import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { CardActions } from '@/components/ui/card-actions';
import type { Subject } from '@/lib/api/subjects';
import { scoreText } from '@/lib/grades/marks';

interface SubjectCardProps {
  subject: Subject;
  onEdit: () => void;
  onRemove: () => void;
}

export function SubjectCard({ subject, onEdit, onRemove }: SubjectCardProps) {
  const { name, emoji, coefficient, isUsed } = subject;
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        {emoji ? <Text aria-hidden>{emoji}</Text> : null}
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink[900] }}>
          {name}
        </Text>
        <Text style={{ fontSize: 13, color: colors.ink[500] }}>
          {`coef. ${scoreText(coefficient)}`}
        </Text>
      </View>
      <CardActions
        of={name}
        onEdit={onEdit}
        onRemove={onRemove}
        removeLabel={isUsed ? 'Archiver' : 'Supprimer'}
      />
    </View>
  );
}
