import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { readInvoice, type Invoice } from '@/lib/api/billing';

/**
 * "Encaisser un paiement" of the unpaid instalments leads to the page of the invoices with one
 * of them. It is read once, and handed over unless it was settled in the meantime: a live query
 * would read it again after the payment, and close what says that the payment was received.
 */
export function useAskedInvoice(onFound: (invoice: Invoice) => void): { isUnread: boolean } {
  const { receive } = useLocalSearchParams<{ receive?: string }>();
  const [isUnread, setUnread] = useState(false);

  useEffect(() => {
    if (!receive) return;
    readInvoice(receive).then(
      (invoice) => {
        if (invoice.balance > 0) onFound(invoice);
      },
      () => setUnread(true),
    );
  }, [receive, onFound]);

  return { isUnread };
}
