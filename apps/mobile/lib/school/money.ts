import { formatMoney } from '@ecole-saas/shared';

import { currentLanguage } from '@/lib/i18n';
import { decimalMark } from '@/lib/i18n/punctuation';

/** A dinar has a thousand millimes. */
const DECIMALS = 3;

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
