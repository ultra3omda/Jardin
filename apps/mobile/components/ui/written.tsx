import type { TextStyle } from 'react-native';

import { Text, type TextProps } from '@klasso/ui-mobile';

/** Exists in react-native-web only, hence not in the types of a text. */
const OWN_DIRECTION = { unicodeBidi: 'plaintext' } as TextStyle;

/**
 * What somebody wrote, in the text of the design system. Each paragraph runs its own way: a note
 * is often in French, then in Arabic. A phone sees to it by itself; a browser gives them all the
 * direction of the first one. `WrittenText` does the same for the screens that are not converted.
 */
export function Written({ style, ...props }: TextProps) {
  return <Text {...props} style={[style, OWN_DIRECTION]} />;
}
