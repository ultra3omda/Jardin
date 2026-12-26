import type { TextStyle } from 'react-native';

import { Text, type TextProps } from '@klasso/ui-mobile';

/** Exists in react-native-web only, hence not in the types of a text. */
const OWN_DIRECTION = { unicodeBidi: 'plaintext' } as TextStyle;

/**
 * What somebody wrote, on several lines, in the text of the design system. Each paragraph runs its
 * own way: a remark is often in French, then in Arabic. A phone sees to it by itself; a browser
 * gives them all the direction of the first one. (`WrittenText` is the same for the screens that
 * are not converted yet.)
 */
export function Written({ style, ...props }: TextProps) {
  return <Text {...props} style={[OWN_DIRECTION, style]} />;
}
