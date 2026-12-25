import { currentIntlLocale, currentLanguage, type AppLanguage } from '.';

/** "amandes, gluten", with the comma of the language. */
export function listOf(items: string[]): string {
  return items.join(currentLanguage() === 'ar' ? '، ' : ', ');
}

/** What comes before the tenths: 12,5 in French, 12.5 in English. */
export function decimalMark(): string {
  return currentLanguage() === 'en' ? '.' : ',';
}

const THOUSANDS: Record<AppLanguage, string> = { fr: '', en: ',', es: '.', ar: '.' };

/** What sets the thousands of an amount apart, besides a space: 1,450 in English, 1.450 in Arabic. */
export function thousandsMark(): string {
  return THOUSANDS[currentLanguage()];
}

/** "Jeudi 15 octobre": in a title, only the first letter takes a capital. */
export function asTitle(text: string): string {
  return text.charAt(0).toLocaleUpperCase(currentIntlLocale()) + text.slice(1);
}
