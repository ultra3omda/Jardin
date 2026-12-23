/** What a school is offered for a pupil. Named here because the engine of the phone app cannot. */
const COUNTRIES: Record<string, string> = {
  TN: 'Tunisie',
  FR: 'France',
  DZ: 'Algérie',
  MA: 'Maroc',
  LY: 'Libye',
  EG: 'Égypte',
  SA: 'Arabie saoudite',
  AE: 'Émirats arabes unis',
  BE: 'Belgique',
  CH: 'Suisse',
  CA: 'Canada',
};

const LANGUAGES: Record<string, string> = {
  ar: 'arabe',
  fr: 'français',
  en: 'anglais',
  es: 'espagnol',
  de: 'allemand',
  it: 'italien',
};

export const USUAL_COUNTRIES = Object.keys(COUNTRIES);
export const USUAL_LANGUAGES = Object.keys(LANGUAGES);

/** `TN` → `Tunisie`. A code nobody knows is shown as it is. */
export function countryName(code: string): string {
  return COUNTRIES[code] ?? askEngine('region', code);
}

/** `ar` → `arabe`. */
export function languageName(code: string): string {
  return LANGUAGES[code] ?? askEngine('language', code);
}

function askEngine(type: 'region' | 'language', code: string): string {
  try {
    return new Intl.DisplayNames('fr', { type }).of(code) ?? code;
  } catch {
    return code; // Not even the shape of a code, or an engine that names nothing.
  }
}
