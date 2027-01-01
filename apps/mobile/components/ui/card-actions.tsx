import { RADIUS_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { Tap, Text, type TextTone } from '@klasso/ui-mobile';

interface CardActionsProps {
  /** What the card is about, for a screen reader: "le menu du jeudi 15 octobre". */
  of: string;
  onEdit: () => void;
  onRemove: () => void;
  /** When the entry is put aside rather than deleted: "Archiver". */
  removeLabel?: string;
}

/** The words start where the text of the card does: the room of a finger goes into its margin. */
const INSET = 8;

/**
 * The line of the actions, at the bottom of a card. The room of a finger around each word goes
 * into the margins of the card: the words stand where its texts do, and as far from its edge.
 */
export const CARD_ACTIONS_ROW: ViewStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 8,
  marginTop: 4,
  marginStart: -INSET,
  marginBottom: -12,
};

/** What can be done with the entry of a card. */
export function CardActions({ of, onEdit, onRemove, removeLabel }: CardActionsProps) {
  const { t } = useTranslation();
  const edit = t('common.edit');
  const remove = removeLabel ?? t('common.delete');
  return (
    <View style={CARD_ACTIONS_ROW}>
      <CardAction label={edit} name={`${edit} ${of}`} onPress={onEdit} />
      <CardAction label={remove} name={`${remove} ${of}`} tone="negative" onPress={onRemove} />
    </View>
  );
}

interface CardActionProps {
  label: string;
  /** What a screen reader says: the action, and the entry it is about. */
  name: string;
  /** `negative` for what removes; the colour that acts otherwise. */
  tone?: TextTone;
  /** An answer is awaited. */
  disabled?: boolean;
  onPress: () => void;
}

const PLACE: ViewStyle = {
  justifyContent: 'center',
  paddingHorizontal: INSET,
  borderRadius: RADIUS_PX.control,
};

export function CardAction({ label, name, tone = 'action', disabled, onPress }: CardActionProps) {
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={name}
      disabled={disabled}
      tint={tone === 'action' ? 'action' : 'sunken'}
      style={PLACE}
    >
      <Text variant="hintStrong" tone={tone}>
        {label}
      </Text>
    </Tap>
  );
}
