import React from 'react';

import type { ReactPdfPrimitives } from '../../common/pdf/react-pdf';
import { block, buildPaper, type Kit, type Paper } from './paper';

interface Payer {
  name: string;
  details: string[];
}

/** An invoice with everything written as it is read on paper. */
export interface InvoicePage extends Paper {
  title: string;
  /** Its state and its dates. */
  details: string[];
  /** Null when it is for no pupil in particular. */
  payer: Payer | null;
  lines: { label: string; quantity: string; unitPrice: string; amount: string }[];
  payments: { paidOn: string; method: string; reference: string; amount: string }[];
  totals: { label: string; amount: string }[];
  /** What is left to do about it: an amount to pay, or nothing any more. */
  outcome: { label: string; amount: string | null };
  notes: string | null;
}

/** The share of the width, in percent, and the side of the text. */
type Column = [width: string, side?: 'right'];

const LINES: Column[] = [['46%'], ['12%', 'right'], ['21%', 'right'], ['21%', 'right']];
const PAYMENTS: Column[] = [['19%'], ['24%'], ['36%'], ['21%', 'right']];

function table({ View, Text, styles }: Kit, columns: Column[], head: string[], rows: string[][]) {
  const cells = (values: string[], isHead: boolean) =>
    values.map((value, index) => {
      const [width, textAlign] = columns[index] ?? ['auto'];
      const isBold = isHead || index === values.length - 1;
      return (
        <Text key={index} style={[{ width, textAlign }, isBold ? styles.bold : {}]}>
          {value}
        </Text>
      );
    });
  return (
    <View>
      <View style={styles.tableHead}>{cells(head, true)}</View>
      {rows.map((row, index) => (
        <View key={index} style={styles.tableRow} wrap={false}>
          {cells(row, false)}
        </View>
      ))}
    </View>
  );
}

function totals({ View, Text, styles }: Kit, { totals: sums, outcome }: InvoicePage) {
  return (
    <View style={styles.totals} wrap={false}>
      {sums.map(({ label, amount }) => (
        <View key={label} style={styles.total}>
          <Text>{label}</Text>
          <Text style={styles.bold}>{amount}</Text>
        </View>
      ))}
      <View style={styles.outcome}>
        <Text>{outcome.label}</Text>
        {outcome.amount ? <Text>{outcome.amount}</Text> : null}
      </View>
    </View>
  );
}

/** Build the invoice with the primitives of `loadReactPdf()`: their `Text` writes Arabic. */
export function buildInvoiceDocument(
  primitives: ReactPdfPrimitives,
  page: InvoicePage,
): React.ReactElement {
  const { title, details, payer, lines, payments, notes } = page;
  return buildPaper(primitives, page, (kit) => {
    const { View, Text, styles } = kit;
    return (
      <>
        <View style={styles.blocks}>
          {payer ? block(kit, 'Facturé à', payer.name, payer.details) : null}
          {block(kit, 'Objet', title, details)}
        </View>
        {table(
          kit,
          LINES,
          ['Désignation', 'Quantité', 'Prix unitaire', 'Montant'],
          lines.map(({ label, quantity, unitPrice, amount }) => [
            label,
            quantity,
            unitPrice,
            amount,
          ]),
        )}
        {payments.length > 0 ? (
          <>
            <Text style={styles.heading}>Paiements reçus</Text>
            {table(
              kit,
              PAYMENTS,
              ['Date', 'Moyen de paiement', 'Référence', 'Montant'],
              payments.map(({ paidOn, method, reference, amount }) => [
                paidOn,
                method,
                reference,
                amount,
              ]),
            )}
          </>
        ) : null}
        {totals(kit, page)}
        {notes ? (
          <View style={styles.notes}>
            <Text style={styles.blockTitle}>Notes</Text>
            {paragraphsOf(notes).map((paragraph, index) => (
              <Text key={index}>{paragraph}</Text>
            ))}
          </View>
        ) : null}
      </>
    );
  });
}

/** Printed one by one, because a text takes the direction of its first letter. */
const paragraphsOf = (notes: string): string[] =>
  notes.split(/\r?\n/).map((paragraph) => paragraph || ' ');
