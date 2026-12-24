import { Pressable, Text, type ViewStyle } from 'react-native';
import { colors, fonts } from '@klasso/ui-mobile';
import { OutsideLink } from './outside-link';

type TextLinkProps = { label: string } & (
  | { /** A page of the site. */ address: string }
  | { /** What it does in the app. */ onPress: () => void }
);

const PLACE: ViewStyle = { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 6 };

/** A quiet way to another page, under or beside the main action. */
export function TextLink({ label, ...way }: TextLinkProps) {
  const words = (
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
  );
  return 'address' in way ? (
    <OutsideLink address={way.address} hitSlop={4} style={PLACE}>
      {words}
    </OutsideLink>
  ) : (
    <Pressable accessibilityRole="button" onPress={way.onPress} hitSlop={4} style={PLACE}>
      {words}
    </Pressable>
  );
}
