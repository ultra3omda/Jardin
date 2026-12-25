'use client';

import type { FeeInvoices } from '@/lib/api/fee-invoices';
import type { FeeAssignment } from '@/lib/api/fees';
import { sumOf } from '@/lib/billing/parent-stats';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { linksTo } from './invoice-links';
import { OtherFees } from './taken-with-it';

/** What is left to do about a fee that stays, to ask as little as possible of the family. */
export type WayOut = 'cancelInvoices' | 'lowerAmount' | 'undoPayment';

/** `null` when nothing was received on its invoices: it can be taken back with them. */
export function wayOutOf(
  { invoices, paidAmount, lowestAmount }: FeeInvoices,
  { installments }: Pick<FeeAssignment, 'installments'>,
): WayOut | null {
  const isPaid = paidAmount > 0 || invoices.some(({ canBeCancelled }) => !canBeCancelled);
  if (!isPaid) return null;
  if (invoices.some(({ canBeCancelled }) => canBeCancelled)) return 'cancelInvoices';
  const total = sumOf(installments.map(({ amount }) => amount));
  return lowestAmount < total ? 'lowerAmount' : 'undoPayment';
}

/** Why a fee cannot be taken back any more, and what to do instead. */
export function WhyItStays({ known, wayOut }: { known: FeeInvoices; wayOut: WayOut }) {
  const t = useSchoolTexts('fees');
  const { money } = useFormats();
  const { invoices, otherFees, paidAmount, lowestAmount } = known;
  const unpaid = invoices.filter(({ canBeCancelled }) => canBeCancelled);
  const paid = invoices.filter(({ canBeCancelled }) => !canBeCancelled);
  const amount = money(lowestAmount);
  // Otherwise, what is left of an invoice paid in part is still asked for.
  const isAllPaid = lowestAmount === paidAmount;
  return (
    <>
      {paidAmount > 0
        ? t('takeBack.paid', { amount: money(paidAmount) })
        : t.rich('takeBack.held', linksTo(paid))}{' '}
      {wayOut === 'cancelInvoices' && (
        <>
          {t.rich(isAllPaid ? 'takeBack.cancelThenLower' : 'takeBack.cancelThenLowerSome', {
            ...linksTo(unpaid),
            amount,
          })}{' '}
          <OtherFees fees={otherFees} count={unpaid.length} />
        </>
      )}
      {wayOut === 'lowerAmount' &&
        t(isAllPaid ? 'takeBack.lower' : 'takeBack.lowerSome', { amount })}
      {wayOut === 'undoPayment' && (
        <>
          {t('takeBack.cannotLower')}{' '}
          {paid.length > 0 && t.rich('takeBack.undoPayment', linksTo(paid))}
        </>
      )}
    </>
  );
}
