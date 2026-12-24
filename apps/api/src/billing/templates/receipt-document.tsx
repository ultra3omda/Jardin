import React from 'react';

import type { ReactPdfPrimitives } from '../../common/pdf/react-pdf';
import { block, buildPaper, type Paper } from './paper';

/** The proof of one payment, with everything written as it is read on paper. */
export interface ReceiptPage extends Paper {
  amount: string;
  method: string;
  paidOn: string;
  /** The invoice it was paid on. */
  invoice: string;
  payer: { name: string; details: string[] } | null;
  /** Where the invoice stood once it was received. */
  outcome: { label: string; amount: string | null };
}

export function buildReceiptDocument(
  primitives: ReactPdfPrimitives,
  page: ReceiptPage,
): React.ReactElement {
  const { amount, method, paidOn, invoice, payer, outcome } = page;
  return buildPaper(primitives, page, (kit) => {
    const { View, Text, styles } = kit;
    return (
      <>
        <View style={styles.blocks}>
          {block(kit, 'Montant reçu', amount)}
          {block(kit, 'Payé le', paidOn)}
        </View>
        <View style={styles.blocks}>
          {block(kit, 'Moyen de paiement', method)}
          {payer ? block(kit, 'Pour', payer.name, payer.details) : null}
        </View>
        <Text style={styles.heading}>{invoice}</Text>
        <View style={styles.total}>
          <Text>{outcome.label}</Text>
          {outcome.amount ? <Text style={styles.bold}>{outcome.amount}</Text> : null}
        </View>
      </>
    );
  });
}
