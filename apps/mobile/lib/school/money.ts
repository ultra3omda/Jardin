import { formatMoney } from '@ecole-saas/shared';
import { getLocales } from 'expo-localization';

import { plainDigits } from '@klasso/ui-mobile';
import { currentLanguage } from '@/lib/i18n';
import { decimalMark, thousandsMark } from '@/lib/i18n/punctuation';

/** A dinar has a thousand millimes. */
const DECIMALS = 3;

/** A comma or a point, and those of Arabic keyboards (٫ and ،). */
const SEPARATOR = /[.,\u066b\u060c]/g;
const NEITHER_DIGIT_NOR_SEPARATOR = /[^\d.,\u066b\u060c]/g;

/** An amount, in the language of the app: "1 450,500 TND". */
export function formatAmount(amount: number, currency?: string): string {
  return formatMoney(amount, currency, currentLanguage());
}

/** « +100,000 TND » or « -50,125 TND », the sign where the language writes a minus. */
export function signedAmount(amount: number, isAdded: boolean, currency?: string): string {
  const taken = formatAmount(-amount, currency);
  return isAdded ? taken.replace('-', '+') : taken;
}

/** An amount as somebody would type it, to show the way: "120,500". */
export function typedAmount(amount: number): string {
  return amount.toFixed(DECIMALS).replace('.', decimalMark());
}

/**
 * An amount while it is typed, with the signs that the app writes in its language. The keypad of a
 * phone has one key besides the digits, that of its region: the comma of a French phone announces
 * the decimals even in English, where a comma otherwise sets the thousands apart.
 */
export function cleanAmount(typed: string): string {
  const [{ decimalSeparator }] = getLocales();
  const [thousands, mark] = [thousandsMark(), decimalMark()];
  const [whole = '', ...decimals] = plainDigits(typed)
    .replace(NEITHER_DIGIT_NOR_SEPARATOR, '')
    .replace(SEPARATOR, (sign) => (sign === thousands && sign !== decimalSeparator ? sign : mark))
    .split(mark);
  return decimals.length > 0 ? whole + mark + decimals.join('').replace(/\D/g, '') : whole;
}
