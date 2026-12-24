'use client';

import { useTranslations } from 'next-intl';

import { NotSaved } from '@/components/crud/not-saved';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ApiError } from '@/lib/api/api-error';
import { mayBeRecorded } from '@/lib/api/money-write';
import { useFormats } from '@/lib/i18n/use-formats';

/** What is left to pay, when a colleague recorded a payment in the meantime. */
function balanceIn(error: unknown): number | undefined {
  if (!(error instanceof ApiError) || error.code !== 'PAYMENT_EXCEEDS_BALANCE') return undefined;
  const { balance } = (error.body ?? {}) as { balance?: unknown };
  return typeof balance === 'number' ? balance : undefined;
}

/** Why a payment is not recorded, or that nobody knows whether it is. */
export function PaymentNotRecorded({ error, currency }: { error: unknown; currency: string }) {
  const t = useTranslations('invoices');
  const tErrors = useTranslations('fields.errors');
  const { money } = useFormats();
  if (!error) return null;

  const balance = balanceIn(error);
  if (balance === undefined && !mayBeRecorded(error)) {
    return <NotSaved what={t('notReceived')} error={error} />;
  }
  return (
    <Alert variant="destructive">
      <AlertDescription>
        {balance === undefined
          ? t('maybeReceived')
          : tErrors('balance', { balance: money(balance, currency) })}
      </AlertDescription>
    </Alert>
  );
}
