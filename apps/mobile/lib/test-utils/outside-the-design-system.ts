/**
 * What a converted screen may not write (design-system/klasso/MASTER.md § 12). Each rule is one
 * that a reading of the source settles for certain; what needs the eye stays with the reviews.
 */
import { coloursOutsideTokens } from './colours-outside-tokens';

/** `colors.red` was kept for the screens that were not converted: here it is `statusColors.negative`. */
const RED_OF_V7 = /\bcolors\.red\b/g;
/** An icon is named by what it means (`Icon`), never taken from the font that draws it today. */
const ICON_FONT = /from\s+['"]@expo\/vector-icons['"]/g;
/** What a file takes from React Native. */
const FROM_REACT_NATIVE = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]react-native['"]/g;
/** `Text`, also under another name: `TextInput` and `TextStyle` are other words. */
const BARE_TEXT = /^Text(?:\s+as\s+\w+)?$/;
/**
 * A fixed opacity between 0 and 1: what cannot be pressed says so by its colour, never by fading.
 * An animated value, 0 and 1 are left alone; so is `shadowOpacity`, which fades a shadow.
 */
const FADED = /\bopacity(?::|=\{)[^,;}\n]*?(?<![\w.])0?\.\d+/g;
const CAPITALS = /textTransform:\s*['"]uppercase['"]/g;

function bareTexts(source: string): string[] {
  return [...source.matchAll(FROM_REACT_NATIVE)]
    .flatMap(([, names]) => names.split(','))
    .map((name) => name.trim().replace(/^type\s+/, ''))
    .filter((name) => BARE_TEXT.test(name))
    .map(() => "Text from 'react-native'");
}

/** Everything in a source file that leaves the design system, as it is written there. */
export function outsideTheDesignSystem(source: string): string[] {
  return [
    ...coloursOutsideTokens(source),
    ...(source.match(RED_OF_V7) ?? []),
    ...(source.match(ICON_FONT) ?? []).map(() => 'Ionicons'),
    ...bareTexts(source),
    ...(source.match(FADED) ?? []),
    ...(source.match(CAPITALS) ?? []),
  ];
}
