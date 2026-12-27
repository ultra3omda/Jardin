import { loadAsync, type FontSource } from 'expo-font';

/**
 * Fetches font files under the family names given. On a phone, a font that expo-font has loaded
 * can be written with at once. A browser needs more: see `fetch-fonts.web.ts`.
 */
export async function fetchFonts(files: Record<string, FontSource>): Promise<void> {
  await loadAsync(files);
}
