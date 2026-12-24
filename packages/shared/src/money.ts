import { intlLocaleOf } from './calendar';
import type { Locale } from './index';

/** Dinars are counted in thousandths. */
const DECIMALS = 3;

/**
 * An amount as people read it in their language: "1 450,500 TND". Each currency
 * comes with its own decimals: three for the dinar, two for the euro.
 */
export function formatMoney(amount: number, currency = 'TND', locale: Locale = 'fr'): string {
  const readers = intlLocaleOf(locale);
  try {
    return new Intl.NumberFormat(readers, { style: 'currency', currency }).format(amount);
  } catch {
    // Not the code of a currency: a school may have typed "DT".
    const digits = amount.toLocaleString(readers, { minimumFractionDigits: DECIMALS });
    return `${digits} ${currency}`.trim();
  }
}
