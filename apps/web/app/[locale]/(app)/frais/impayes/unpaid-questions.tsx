'use client';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  invoiceInstalments,
  remindParents,
  useFeeWrite,
  type InvoicedInstalments,
  type Reminders,
  type UnpaidInstalment,
} from '@/lib/api/fees';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';

import type { NewsLine } from './news';

const LEFT_OUT = ['recentlyReminded', 'notDue', 'left'] as const;

/** Those that the direction has to see to, one by one. */
const TO_SEE_TO = ['outOfReach', 'withoutParent'] as const;

interface Props {
  instalments: UnpaidInstalment[];
  onDone: (news: NewsLine[]) => void;
  onClose: () => void;
}

/** As the API makes them: one for all that a pupil owes for one day, whatever the fees. */
const invoicesFor = (instalments: UnpaidInstalment[]): number =>
  new Set(instalments.map(({ studentId, dueDate }) => `${studentId} ${dueDate}`)).size;

/** Families see an invoice as soon as it exists: this asks first. */
export function InvoiceQuestion({ instalments, onDone, onClose }: Props) {
  const t = useSchoolTexts('unpaid');
  const { money } = useFormats();
  const total = instalments.reduce((sum, { amount }) => sum + amount, 0);
  const notDone = t('notInvoiced');
  const { isPending, send } = useSending(invoiceInstalments, notDone);
  const newsOf = ({ invoices, skipped }: InvoicedInstalments): NewsLine[] => [
    { text: invoices > 0 ? t('invoiced', { count: invoices }) : notDone },
    ...(skipped > 0 ? [{ text: t('alreadyInvoiced', { count: skipped }) }] : []),
  ];
  return (
    <ConfirmDialog
      open
      title={t('invoiceQuestion', { count: instalments.length })}
      description={t('invoiceText', { count: invoicesFor(instalments), amount: money(total) })}
      confirmLabel={t('invoice')}
      loading={isPending}
      onConfirm={() => send(instalments, (answer) => onDone(newsOf(answer)))}
      onCancel={onClose}
    />
  );
}

/** One message per pupil, however many instalments are late. The answer names whom to see to. */
export function RemindQuestion({ instalments, onDone, onClose }: Props) {
  const t = useSchoolTexts('unpaid');
  const notDone = t('notReminded');
  const { isPending, send } = useSending(remindParents, notDone);
  const newsOf = ({ sent, withoutPhone, skipped, ...named }: Reminders): NewsLine[] => [
    { text: sent > 0 ? t('reminding', { count: sent }) : notDone },
    ...(withoutPhone > 0 ? [{ text: t('withoutPhone', { count: withoutPhone }) }] : []),
    ...TO_SEE_TO.filter((why) => named[why].length > 0).map((why) => ({
      text: t(why, { count: named[why].length }),
      pupils: named[why],
    })),
    ...LEFT_OUT.filter((why) => skipped[why] > 0).map((why) => ({
      text: t(`skipped.${why}`, { count: skipped[why] }),
    })),
  ];
  return (
    <ConfirmDialog
      open
      title={t('remindQuestion', {
        count: new Set(instalments.map(({ studentId }) => studentId)).size,
      })}
      description={t('remindText')}
      confirmLabel={t('remind')}
      loading={isPending}
      onConfirm={() => send(instalments, (answer) => onDone(newsOf(answer)))}
      onCancel={onClose}
    />
  );
}

/** After a failure the question stays, to try again. */
function useSending<Answer>(
  act: (token: string, installmentIds: string[]) => Promise<Answer>,
  notDone: string,
) {
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const { isPending, mutate } = useFeeWrite(act);
  const send = (instalments: UnpaidInstalment[], onSuccess: (answer: Answer) => void) =>
    mutate(
      instalments.map(({ installmentId }) => installmentId),
      {
        onSuccess,
        onError: (error) => toast.error(`${notDone} ${errorMessage(error)}`),
      },
    );
  return { isPending, send };
}
