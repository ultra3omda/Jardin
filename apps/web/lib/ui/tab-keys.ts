/**
 * The place of the tab that a key leads to, from the one at `index`: the arrows go to its
 * neighbours and turn round at both ends, Home and End go to the first and the last.
 * `null` for a key that moves nothing.
 */
export function tabAfterKey(
  key: string,
  { index, count, isRightToLeft }: { index: number; count: number; isRightToLeft: boolean },
): number | null {
  const right = isRightToLeft ? -1 : 1;
  const targets: Record<string, number> = {
    ArrowRight: index + right,
    ArrowLeft: index - right,
    Home: 0,
    End: count - 1,
  };
  return Object.hasOwn(targets, key) ? (targets[key] + count) % count : null;
}
