import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Tap, Text, statusColors, useTheme } from '@klasso/ui-mobile';

interface CardActionsProps {
  /** What the card is about, for a screen reader: "le menu du jeudi 15 octobre". */
  of: string;
  onEdit: () => void;
  onRemove: () => void;
  /** When the entry is put aside rather than deleted: "Archiver". */
  removeLabel?: string;
}

/** Around the word, so that the finger has its room: the word itself stays at the margin. */
const INSET = 8;

/** What can be done with the entry of a card. */
export function CardActions({ of, onEdit, onRemove, removeLabel }: CardActionsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const edit = t('common.edit');
  const remove = removeLabel ?? t('common.delete');
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginStart: -INSET, marginBottom: -INSET }}>
      <CardAction label={edit} name={`${edit} ${of}`} color={theme.primaryText} onPress={onEdit} />
      <CardAction
        label={remove}
        name={`${remove} ${of}`}
        color={statusColors.negative.fg}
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
    <Tap
      onPress={onPress}
      accessibilityLabel={name}
      tint="sunken"
      style={{ justifyContent: 'center', paddingHorizontal: INSET, borderRadius: INSET }}
    >
      <Text variant="hintStrong" style={{ color }}>
        {label}
      </Text>
    </Tap>
  );
}
