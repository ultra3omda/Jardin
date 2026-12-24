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
  const edit = t('common.edit');
  const remove = removeLabel ?? t('common.delete');
  return (
    <View style={{ flexDirection: 'row', gap: 16, marginTop: 10 }}>
      <CardAction label={edit} name={`${edit} ${of}`} color={colors.teal[700]} onPress={onEdit} />
      <CardAction
        label={remove}
        name={`${remove} ${of}`}
        color={colors.danger}
        onPress={onRemove}
      />
    </View>
  );
}

interface CardActionProps {
  label: string;
  /** What a screen reader says: the action, and the entry it is about. */
  name: string;
  color: string;
  onPress: () => void;
}

export function CardAction({ label, name, color, onPress }: CardActionProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={name} hitSlop={8}>
      <Text style={{ color, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}
