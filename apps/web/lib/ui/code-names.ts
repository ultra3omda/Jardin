const COUNTRY_NAMES = new Intl.DisplayNames('fr', { type: 'region' });
const LANGUAGE_NAMES = new Intl.DisplayNames('fr', { type: 'language' });

/** `TN` → `Tunisie`. A code nobody knows is shown as it is. */
export const countryName = (code: string) => nameOf(COUNTRY_NAMES, code);

/** `ar` → `arabe`. */
export const languageName = (code: string) => nameOf(LANGUAGE_NAMES, code);

function nameOf(names: Intl.DisplayNames, code: string): string {
  try {
    return names.of(code) ?? code;
  } catch {
    return code; // Not even the shape of a code.
  }
}
