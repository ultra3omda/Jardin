import { Pressable, Text } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';

interface StatusChoiceProps {
  /** What a screen reader says: the pupil and the status. */
  name: string;
  label: string;
  color: string;
  isChosen: boolean;
  disabled?: boolean;
  onChoose: () => void;
}

/** One of the statuses of a pupil, side by side with the others. */
export function StatusChoice({
  name,
  label,
  color,
  isChosen,
  disabled,
  onChoose,
}: StatusChoiceProps) {
  return (
    <Pressable
      onPress={onChoose}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={name}
      aria-checked={isChosen}
      style={{
        flex: 1,
        minHeight: 44,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: isChosen ? color : colors.paper[50],
        borderWidth: 1,
        borderColor: isChosen ? color : colors.paper[100],
      }}
    >
      <Text
        style={{
          fontSize: 12,
          fontWeight: '700',
          color: isChosen ? colors.white : colors.ink[500],
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
