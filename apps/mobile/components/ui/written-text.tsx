import { Text as PhoneText, type TextStyle } from 'react-native';

import { Text, type TextProps } from '@klasso/ui-mobile';

/** Exists in react-native-web only, hence not in the types of a text. */
const OWN_DIRECTION = { unicodeBidi: 'plaintext' } as TextStyle;

/**
 * What somebody wrote, on several lines. Each paragraph runs its own way: an
 * announcement is often in French, then in Arabic. A phone sees to it by
 * itself; a browser gives them all the direction of the first one.
 *
 * A converted screen gives a `variant`, and the text is one of the design system. Without one it
 * is written as before, for the screens that still give their own sizes.
 */
export function WrittenText({ style, variant, tone, ...props }: TextProps) {
  if (variant || tone) {
    return <Text {...props} variant={variant} tone={tone} style={[style, OWN_DIRECTION]} />;
  }
  return <PhoneText {...props} style={[style, OWN_DIRECTION]} />;
}
