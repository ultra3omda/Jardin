'use client';

import { useState } from 'react';

import { useSendOnce } from '@/components/crud/use-send-once';
import type { Invoice, NewPayment } from '@/lib/api/billing';
import { mayBeRecorded, useMoneyWrite } from '@/lib/api/money-write';

import {
  arrivedIn,
  mayHaveArrived,
  receivePayment,
  type Attempt,
  type Received,
} from './receive-payment';

/** Records a payment of an invoice, given as it is now, and says what became of it. */
export function useReceivePayment(invoice: Invoice) {
  const [recorded, setRecorded] = useState<Received>();
  const { mutateAsync, variables, error, isPending } = useMoneyWrite(receivePayment);
  const send = useSendOnce(async (attempt: Attempt) => setRecorded(await mutateAsync(attempt)));
  // Reading the invoice again, as when the connection is back, also ends the doubt.
  const found =
    variables && mayHaveArrived(error) ? arrivedIn(invoice, variables, error) : undefined;
  return {
    received: recorded ?? found,
    error,
    isSending: isPending,
    /** Nobody knows whether it is recorded: only the same payment may be sent. */
    isInDoubt: mayBeRecorded(error),
    record: (payment: NewPayment) => {
      const known = invoice.payments.map(({ id }) => id);
      send({ invoiceId: invoice.id, payment, known, isAgain: false });
    },
    recordAgain: () => {
      if (variables) send({ ...variables, isAgain: true });
    },
  };
}

export type ReceivingPayment = ReturnType<typeof useReceivePayment>;
