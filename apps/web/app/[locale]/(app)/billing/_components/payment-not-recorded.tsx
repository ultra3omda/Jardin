'use client';

import { useTranslations } from 'next-intl';

import { WriteFailed } from '@/components/crud/write-failed';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ApiError } from '@/lib/api/api-error';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';

/** What is left to pay, when a colleague recorded a payment in the meantime. */
function balanceIn(error: unknown): number | undefined {
  if (!(error instanceof ApiError) || error.code !== 'PAYMENT_EXCEEDS_BALANCE') return undefined;
  const { balance } = (error.body ?? {}) as { balance?: unknown };
  return typeof balance === 'number' ? balance : undefined;
}

/** The same payment was recorded a moment ago: this one is not missing. */
const isDuplicate = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'DUPLICATE_PAYMENT';

/** Why a payment is not recorded, or that nobody knows whether it is. */
export function PaymentNotRecorded({ error, currency }: { error: unknown; currency: string }) {
  const t = useTranslations('invoices');
  const tErrors = useTranslations('fields.errors');
  const errorMessage = useErrorMessage();
  const { money } = useFormats();
  const balance = balanceIn(error);
  if (balance === undefined && !isDuplicate(error)) {
    return <WriteFailed what={t('notReceived')} maybe={t('maybeReceived')} error={error} />;
  }
  return (
    <Alert variant="destructive">
      <AlertDescription>
        {balance === undefined
          ? errorMessage(error)
          : tErrors('balance', { balance: money(balance, currency) })}
      </AlertDescription>
    </Alert>
  );
}
