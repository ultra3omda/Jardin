'use client';

import { asWritten, isPaymentMethod } from '@ecole-saas/shared';
import { useLocale, useTranslations } from 'next-intl';

interface PaymentWords {
  /** « Chèque ». A method Klasso no longer offers is shown as it was written. */
  methodOf: (method: string) => string;
  /** « Numéro du chèque : 0001234 ». */
  referenceOf: (method: string, reference: string) => string;
}

/** How a payment was made, received or spent, in the language of the page. */
export function usePaymentWords(): PaymentWords {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  return {
    methodOf: (method) => (isPaymentMethod(method) ? t(`methods.${method}`) : method),
    referenceOf: (method, value) => {
      const label = method === 'cheque' ? t('chequeNumber') : t('reference');
      return tCommon('labelled', { label, value: asWritten(value, locale) });
    },
  };
}
