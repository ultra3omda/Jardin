/**
 * What a shared component may not write a colour with: a code of its own, or a name of V7 whose
 * colour no longer says what the name does (`ambre` is teal). It writes with `semantic`,
 * `statusColors` and `useTheme()` (design-system/klasso/MASTER.md § 12).
 */
/** Between quotes, as a colour is written: the number of an issue in a comment is not one. */
const HEX = /(?<=['"`])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?=['"`])/gi;
const NAME_OF_V7 = /\bcolors\.(?:ambre|teal|gold|grape|navy|red)\b/g;

/** Each colour of a source file that does not come from the tokens, as it is written there. */
export function coloursOutsideTokens(source: string): string[] {
  return [...(source.match(HEX) ?? []), ...(source.match(NAME_OF_V7) ?? [])];
}
