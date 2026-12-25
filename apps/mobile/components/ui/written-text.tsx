import { Text, type TextProps, type TextStyle } from 'react-native';

/** Exists in react-native-web only, hence not in the types of a text. */
const OWN_DIRECTION = { unicodeBidi: 'plaintext' } as TextStyle;

/**
 * What somebody wrote, on several lines. Each paragraph runs its own way: an
 * announcement is often in French, then in Arabic. A phone sees to it by
 * itself; a browser gives them all the direction of the first one.
 */
export function WrittenText({ style, ...props }: TextProps) {
  return <Text {...props} style={[style, OWN_DIRECTION]} />;
}
