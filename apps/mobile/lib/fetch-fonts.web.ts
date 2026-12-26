import { loadAsync, type FontSource } from 'expo-font';

/**
 * Fetches font files under the family names given, and answers once the browser can write with
 * them. expo-font writes their rules in the page, but its own answer comes too early: at once in
 * Safari and Firefox, and after six seconds at most in the others, where a slow network needs
 * more. A text that asks for a family whose file is still on its way is not drawn at all for up to
 * three seconds: so the browser itself is asked, and it answers when each file is there.
 */
export async function fetchFonts(files: Record<string, FontSource>): Promise<void> {
  const refusal = await loadAsync(files).then(
    () => null,
    (error: unknown) => error,
  );
  const families = Object.keys(files);
  const found = await Promise.all(families.map((family) => document.fonts.load(`1em "${family}"`)));
  // No rule for a family: the browser answers at once with nothing, and would write with nothing.
  const missing = families.filter((_, index) => found[index].length === 0);
  if (missing.length > 0) throw refusal ?? new Error(`no font file for ${missing.join(', ')}`);
}
