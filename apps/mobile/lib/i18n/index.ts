import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import { I18nManager, Platform } from 'react-native';
import { intlLocaleOf } from '@ecole-saas/shared';

import type { TenantType } from '@/lib/auth/types';

import fr from './locales/fr';
import en from './locales/en';
import es from './locales/es';
import ar from './locales/ar';
import { getSavedLanguage, saveLanguage } from '../auth/secure-storage';
import { reportError } from '../log';
import './reading-side';

/** Supported app languages with their native label and text direction. */
export const LANGUAGES = [
  { code: 'fr', label: 'Français', rtl: false },
  { code: 'en', label: 'English', rtl: false },
  { code: 'es', label: 'Español', rtl: false },
  { code: 'ar', label: 'العربية', rtl: true },
] as const;

export type AppLanguage = (typeof LANGUAGES)[number]['code'];

const isSupported = (code: string | null | undefined): code is AppLanguage =>
  LANGUAGES.some((l) => l.code === code);

/** The language the app is in. */
export function currentLanguage(): AppLanguage {
  return isSupported(i18n.language) ? i18n.language : 'fr';
}

/** The same with its region: how dates and numbers are written in it. */
export function currentIntlLocale(): string {
  return intlLocaleOf(currentLanguage());
}

/** True for right-to-left locales (Arabic). */
export function isRtlLocale(code: string): boolean {
  return LANGUAGES.find((l) => l.code === code)?.rtl ?? false;
}

/** Whether the screens now run from right to left. A phone only turns at its next launch. */
export function isLayoutRtl(): boolean {
  return Platform.OS === 'web' ? isRtlLocale(currentLanguage()) : I18nManager.isRTL;
}

function resolveDeviceLanguage(): AppLanguage {
  const deviceLang = Localization.getLocales()?.[0]?.languageCode;
  return isSupported(deviceLang) ? deviceLang : 'fr';
}

function resolveSavedLanguage(): AppLanguage | null {
  try {
    const saved = getSavedLanguage();
    return isSupported(saved) ? saved : null;
  } catch (error) {
    reportError('saved language', error);
    return null;
  }
}

/**
 * Gives the layout the direction of a language. A phone keeps it for its next
 * launch: `isRTL` still tells the direction of this one, so it says nothing
 * about what is already kept and must not be compared. A browser page changes
 * at once.
 */
function applyDirection(code: AppLanguage): void {
  const isRtl = isRtlLocale(code);
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    return;
  }
  I18nManager.allowRTL(isRtl);
  I18nManager.forceRTL(isRtl);
}

const initialLang = resolveSavedLanguage() ?? resolveDeviceLanguage();
applyDirection(initialLang);

void i18n.use(initReactI18next).init({
  // The engine of the phones has no Intl.PluralRules: this format counts by itself. A text that
  // counts has two forms (`pupils`, `pupils_plural`), and six in Arabic (`pupils_0` … `pupils_5`).
  compatibilityJSON: 'v3',
  lng: initialLang,
  fallbackLng: 'fr',
  resources: {
    fr: { translation: fr, nursery: fr.nursery },
    en: { translation: en, nursery: en.nursery },
    es: { translation: es, nursery: es.nursery },
    ar: { translation: ar, nursery: ar.nursery },
  },
  // What a nursery does not say in its own words, it says like every school.
  fallbackNS: 'translation',
  interpolation: {
    escapeValue: false,
  },
});

/**
 * Change the app language: switch i18next (text updates live), persist the
 * choice and apply RTL. Returns `rtlChanged` — when true the caller should
 * prompt the user to restart the app so the RTL/LTR layout fully flips (there is
 * no expo-updates reload wired in V7-B; this is the standard RN limitation).
 * Never the case in a browser.
 */
export async function setAppLanguage(code: AppLanguage): Promise<{ rtlChanged: boolean }> {
  await i18n.changeLanguage(code);
  try {
    await saveLanguage(code);
  } catch {
    /* persistence best-effort */
  }
  applyDirection(code);
  return { rtlChanged: Platform.OS !== 'web' && I18nManager.isRTL !== isRtlLocale(code) };
}

/**
 * A school that is only a nursery has children, groups and educators, where the others have
 * pupils, classes and teachers. `nursery.json` says those texts in its words, under the same
 * keys: they are read first while its session is open.
 */
export function speakAsIn(school: TenantType | undefined): void {
  i18n.setDefaultNamespace(school === 'KINDERGARTEN' ? 'nursery' : 'translation');
}

/** Whether the texts are now those of a nursery. */
export function speaksAsANursery(): boolean {
  return i18n.options.defaultNS === 'nursery';
}

export default i18n;
