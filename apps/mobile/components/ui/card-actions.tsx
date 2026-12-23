import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';

interface CardActionsProps {
  /** What the card is about, for a screen reader: "le menu du jeudi 15 octobre". */
  of: string;
  onEdit: () => void;
  onRemove: () => void;
  /** When the entry is put aside rather than deleted: "Archiver". */
  removeLabel?: string;
}

/** What can be done with the entry of a card. */
export function CardActions({ of, onEdit, onRemove, removeLabel }: CardActionsProps) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', gap: 16, marginTop: 10 }}>
      <Action label={t('common.edit')} of={of} color={colors.teal[700]} onPress={onEdit} />
      <Action
        label={removeLabel ?? t('common.delete')}
        of={of}
        color={colors.danger}
        onPress={onRemove}
      />
    </View>
  );
}

interface ActionProps {
  label: string;
  of: string;
  color: string;
  onPress: () => void;
}

function Action({ label, of, color, onPress }: ActionProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${of}`}
      hitSlop={8}
    >
      <Text style={{ color, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}
