import type { Locale } from './index';

type Names = Record<Locale, string>;

/** What a school is offered for a pupil. Named here because the engine of the phone app cannot. */
const COUNTRIES: Record<string, Names> = {
  TN: { fr: 'Tunisie', en: 'Tunisia', ar: 'تونس', es: 'Túnez' },
  FR: { fr: 'France', en: 'France', ar: 'فرنسا', es: 'Francia' },
  DZ: { fr: 'Algérie', en: 'Algeria', ar: 'الجزائر', es: 'Argelia' },
  MA: { fr: 'Maroc', en: 'Morocco', ar: 'المغرب', es: 'Marruecos' },
  LY: { fr: 'Libye', en: 'Libya', ar: 'ليبيا', es: 'Libia' },
  EG: { fr: 'Égypte', en: 'Egypt', ar: 'مصر', es: 'Egipto' },
  SA: {
    fr: 'Arabie saoudite',
    en: 'Saudi Arabia',
    ar: 'المملكة العربية السعودية',
    es: 'Arabia Saudí',
  },
  AE: {
    fr: 'Émirats arabes unis',
    en: 'United Arab Emirates',
    ar: 'الإمارات العربية المتحدة',
    es: 'Emiratos Árabes Unidos',
  },
  BE: { fr: 'Belgique', en: 'Belgium', ar: 'بلجيكا', es: 'Bélgica' },
  CH: { fr: 'Suisse', en: 'Switzerland', ar: 'سويسرا', es: 'Suiza' },
  CA: { fr: 'Canada', en: 'Canada', ar: 'كندا', es: 'Canadá' },
};

const LANGUAGES: Record<string, Names> = {
  ar: { fr: 'arabe', en: 'Arabic', ar: 'العربية', es: 'árabe' },
  fr: { fr: 'français', en: 'French', ar: 'الفرنسية', es: 'francés' },
  en: { fr: 'anglais', en: 'English', ar: 'الإنجليزية', es: 'inglés' },
  es: { fr: 'espagnol', en: 'Spanish', ar: 'الإسبانية', es: 'español' },
  de: { fr: 'allemand', en: 'German', ar: 'الألمانية', es: 'alemán' },
  it: { fr: 'italien', en: 'Italian', ar: 'الإيطالية', es: 'italiano' },
};

export const USUAL_COUNTRIES = Object.keys(COUNTRIES);
export const USUAL_LANGUAGES = Object.keys(LANGUAGES);

/** `TN` → `Tunisie`. A code nobody knows is shown as it is. */
export function countryName(code: string, locale: Locale = 'fr'): string {
  return COUNTRIES[code]?.[locale] ?? askEngine('region', code, locale);
}

/** `ar` → `arabe`. */
export function languageName(code: string, locale: Locale = 'fr'): string {
  return LANGUAGES[code]?.[locale] ?? askEngine('language', code, locale);
}

function askEngine(type: 'region' | 'language', code: string, locale: Locale): string {
  try {
    return new Intl.DisplayNames(locale, { type }).of(code) ?? code;
  } catch {
    return code; // Not even the shape of a code, or an engine that names nothing.
  }
}
