import { TOUCH_TARGET_PX } from '@ecole-saas/shared';
import type { ViewStyle } from 'react-native';
import { Tap, Text } from '@klasso/ui-mobile';
import { OutsideLink } from './outside-link';

type TextLinkProps = { label: string } & (
  | { /** A page of the site. */ address: string }
  | { /** What it does in the app. */ onPress: () => void }
);

const PLACE: ViewStyle = {
  alignSelf: 'center',
  justifyContent: 'center',
  minHeight: TOUCH_TARGET_PX.mobile,
  paddingHorizontal: 8,
};

/** A quiet way to another page, under or beside the main action: in the colour that acts. */
export function TextLink({ label, ...way }: TextLinkProps) {
  const words = (
    <Text variant="hint" tone="action" style={{ textAlign: 'center', textDecorationLine: 'underline' }}>
      {label}
    </Text>
  );
  return 'address' in way ? (
    <OutsideLink address={way.address} style={PLACE}>
      {words}
    </OutsideLink>
  ) : (
    <Tap onPress={way.onPress} tint="none" style={PLACE}>
      {words}
    </Tap>
  );
}
