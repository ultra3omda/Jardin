'use client';

import { asWritten } from '@ecole-saas/shared';
import { useLocale } from 'next-intl';

import type { Invoice } from '@/lib/api/billing';

import { numberOf } from './invoice-name';

/** What an invoice is called inside a sentence. The name of a file takes `numberOf` itself. */
export function useInvoiceNumber(): (invoice: Pick<Invoice, 'number' | 'title'>) => string {
  const locale = useLocale();
  return (invoice) => asWritten(numberOf(invoice), locale);
}
