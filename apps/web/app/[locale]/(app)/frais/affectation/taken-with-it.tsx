'use client';

import type { FeeInvoices } from '@/lib/api/fee-invoices';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** What a fee takes with it: its instalments, the invoices it is on, and what else they ask for. */
export function TakenWithIt({ known }: { known: FeeInvoices }) {
  const t = useSchoolTexts('fees');
  const { invoices, otherFees, parentsTold } = known;
  if (invoices.length === 0) return <>{t('takeBack.text')}</>;
  return (
    <>
      {t('takeBack.invoiced', { count: invoices.length })}{' '}
      <OtherFees fees={otherFees} count={invoices.length} />{' '}
      {parentsTold && t('takeBack.parentsTold')}
    </>
  );
}

interface OtherFeesProps {
  fees: FeeInvoices['otherFees'];
  /** How many invoices they are on. */
  count: number;
}

/** Still owed once these invoices are cancelled, but asked of nobody until invoiced again. */
export function OtherFees({ fees, count }: OtherFeesProps) {
  const t = useSchoolTexts('fees');
  const { and, money } = useFormats();
  if (fees.length === 0) return null;
  const named = and(fees.map(({ feeName, amount }) => `${feeName} (${money(amount)})`));
  return (
    <>{t(fees.length === 1 ? 'takeBack.otherFee' : 'takeBack.otherFees', { count, fees: named })}</>
  );
}
