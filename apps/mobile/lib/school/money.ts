import { formatMoney } from '@ecole-saas/shared';

import { currentLanguage } from '@/lib/i18n';

/** An amount, in the language of the app: "1 450,500 TND". */
export function formatAmount(amount: number, currency?: string): string {
  return formatMoney(amount, currency, currentLanguage());
}
