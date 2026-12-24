import React from 'react';

import type { ReactPdfPrimitives } from '../../common/pdf/react-pdf';

// The primitives are handed over by the caller: `@react-pdf/renderer` cannot be imported here.

export interface PayslipLineProps {
  label: string;
  isDeduction: boolean;
  amount: string;
}

export interface PayslipDocumentProps {
  schoolName: string;
  employeeName: string;
  employeeRole: string;
  /** In words: "octobre 2026". */
  month: string;
  /** The days as they are printed; none for a draft. */
  issuedOn: string | null;
  /** Said in a frame when the payslip is not one to rely on: a draft, or cancelled. */
  warning: string | null;
  /** The payslip that this one takes the place of. */
  replaces: string | null;
  baseSalary: string;
  lines: PayslipLineProps[];
  grossSalary: string;
  totalDeductions: string;
  netSalary: string;
}

export const LEGAL_NOTICE =
  "Ce document ne remplace pas la déclaration légale. Klasso ne calcule ni les cotisations CNSS ni l'impôt sur le revenu : les montants sont ceux que l'école a saisis.";

export function buildPayslipDocument(
  { Document, Page, View, Text, StyleSheet }: ReactPdfPrimitives,
  payslip: PayslipDocumentProps,
): React.ReactElement {
  const styles = StyleSheet.create({
    page: { padding: 40, fontFamily: 'Helvetica', fontSize: 10, color: '#1a1a1a' },
    header: { marginBottom: 18, borderBottom: '2 solid #c1462f', paddingBottom: 10 },
    school: { fontSize: 10, color: '#6b6b6b' },
    title: { fontSize: 20, fontFamily: 'Helvetica-Bold', marginTop: 4, color: '#1f3a5f' },
    month: { fontSize: 12, marginTop: 3 },
    warning: {
      border: '1 solid #c1462f',
      borderRadius: 4,
      padding: 8,
      marginBottom: 14,
      color: '#8f2f1d',
    },
    identity: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 },
    name: { fontSize: 13, fontFamily: 'Helvetica-Bold' },
    muted: { color: '#6b6b6b', marginTop: 2 },
    row: { flexDirection: 'row', paddingVertical: 6, borderBottom: '0.5 solid #ddd3c4' },
    head: { fontFamily: 'Helvetica-Bold', color: '#1f3a5f' },
    label: { flexGrow: 1, flexBasis: 0, paddingRight: 8 },
    amount: { width: 120, textAlign: 'right' },
    total: { fontFamily: 'Helvetica-Bold' },
    net: {
      flexDirection: 'row',
      marginTop: 14,
      padding: 10,
      backgroundColor: '#f5efe4',
      fontSize: 13,
      fontFamily: 'Helvetica-Bold',
      color: '#1f3a5f',
    },
    notice: { marginTop: 22, fontSize: 9, lineHeight: 1.4, color: '#4a4a4a' },
    footer: {
      position: 'absolute',
      bottom: 24,
      left: 40,
      right: 40,
      fontSize: 8,
      color: '#8a8a8a',
    },
  });

  const row = (
    label: string,
    earned: string,
    deducted: string,
    style: Record<string, unknown> = {},
    key?: number,
  ) => (
    <View key={key} style={styles.row} wrap={false}>
      <Text style={{ ...styles.label, ...style }}>{label}</Text>
      <Text style={{ ...styles.amount, ...style }}>{earned}</Text>
      <Text style={{ ...styles.amount, ...style }}>{deducted}</Text>
    </View>
  );

  return (
    <Document title={`Fiche de paie, ${payslip.month}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.school}>{payslip.schoolName}</Text>
          <Text style={styles.title}>Fiche de paie</Text>
          <Text style={styles.month}>{payslip.month}</Text>
        </View>

        {payslip.warning ? (
          <View style={styles.warning}>
            <Text>{payslip.warning}</Text>
          </View>
        ) : null}

        <View style={styles.identity}>
          <View>
            <Text style={styles.name}>{payslip.employeeName}</Text>
            <Text style={styles.muted}>{payslip.employeeRole}</Text>
          </View>
          {payslip.issuedOn ? (
            <Text style={styles.muted}>{`Émise le ${payslip.issuedOn}`}</Text>
          ) : null}
        </View>

        {row('Désignation', 'Gains', 'Retenues', styles.head)}
        {row('Salaire de base', payslip.baseSalary, '')}
        {payslip.lines.map(({ label, amount, isDeduction }, index) =>
          row(label, isDeduction ? '' : amount, isDeduction ? amount : '', {}, index),
        )}
        {row('Totaux', payslip.grossSalary, payslip.totalDeductions, styles.total)}

        <View style={styles.net} wrap={false}>
          <Text style={styles.label}>Net à payer</Text>
          <Text>{payslip.netSalary}</Text>
        </View>

        <Text style={styles.notice}>{LEGAL_NOTICE}</Text>
        {payslip.replaces ? <Text style={styles.notice}>{payslip.replaces}</Text> : null}

        <Text style={styles.footer}>Généré par Klasso</Text>
      </Page>
    </Document>
  );
}
