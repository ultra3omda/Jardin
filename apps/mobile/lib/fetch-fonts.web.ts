import type { FontSource } from 'expo-font';

/**
 * Fetches font files under the family names given, and answers once the browser can write with
 * them. The page loads each face itself, with what every browser has for it (`FontFace`, then
 * `document.fonts`), and not through expo-font: its answer comes before the files are there (at
 * once in Safari and Firefox, after six seconds at most elsewhere), and a text that asks for a
 * family whose file is still on its way is not drawn at all for up to three seconds.
 *
 * A face goes into the page once its file is there, never before: nothing can ask for it early.
 */
export async function fetchFonts(files: Record<string, FontSource>): Promise<void> {
  await Promise.all(Object.entries(files).map(([family, file]) => faceInThePage(family, file)));
}

/** The families this page has, or is fetching: asking again makes nothing twice. */
const faces = new Map<string, Promise<void>>();

function faceInThePage(family: string, file: FontSource): Promise<void> {
  const known = faces.get(family);
  if (known) return known;
  const fetching = fetchFace(family, file);
  faces.set(family, fetching);
  // A file that did not come can be asked for once more.
  fetching.catch(() => faces.delete(family));
  return fetching;
}

async function fetchFace(family: string, file: FontSource): Promise<void> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) {
    throw new Error('this browser cannot load a font by itself');
  }
  const address = addressOf(file);
  if (!address) throw new Error(`the file of ${family} has no address`);
  const face = new FontFace(family, `url(${JSON.stringify(address)})`);
  await face.load();
  document.fonts.add(face);
}

/**
 * Where the file is. In a web build, a font taken with `require` IS its address (a string; an
 * object with a `uri` for what has a width and a height): @expo/metro-config, asset-transformer.
 * The same reading as expo-font makes of it in a browser (FontLoader.web, `uriFromFontSource`),
 * but for the number a phone gives, which a web build never does.
 */
function addressOf(file: FontSource): string | null {
  if (typeof file === 'string') return file || null;
  if (typeof file !== 'object' || file === null) return null;
  const { uri, localUri, default: byDefault } = file as Record<string, unknown>;
  const address = [uri, localUri, byDefault].find((value) => typeof value === 'string' && value);
  return typeof address === 'string' ? address : null;
}
