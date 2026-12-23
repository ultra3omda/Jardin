import { Pressable, Text } from 'react-native';
import { colors, fonts } from '@klasso/ui-mobile';

/** A quiet way to another page, under or beside the main action. */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      hitSlop={4}
      style={{ alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 6 }}
    >
      <Text
        style={{
          fontSize: 13,
          fontFamily: fonts.bodyMedium,
          color: colors.ink[500],
          textDecorationLine: 'underline',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
