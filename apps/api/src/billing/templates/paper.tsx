import React, { type ReactNode } from 'react';

import type { ReactPdfPrimitives } from '../../common/pdf/react-pdf';

/** A school, as its papers show it. */
export interface Letterhead {
  name: string;
  /** How to reach it and its tax id, one line each: those that it gave. */
  details: string[];
  /** A picture that is safe to print, when it has one. */
  logo: Buffer | null;
}

const NAVY = '#14213d';
const CORAL = '#c2461f';
const GREY = '#5f6368';

const createStyles = ({ StyleSheet }: ReactPdfPrimitives) =>
  StyleSheet.create({
    page: {
      padding: 40,
      paddingBottom: 60,
      fontFamily: 'Helvetica',
      fontSize: 10,
      color: '#1a1a1a',
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      borderBottom: `2px solid ${NAVY}`,
      paddingBottom: 12,
      marginBottom: 22,
    },
    school: { flexDirection: 'row', width: '62%' },
    logo: { width: 52, height: 52, marginRight: 12, objectFit: 'contain' },
    schoolText: { flex: 1 },
    schoolName: { fontSize: 16, fontWeight: 700, color: NAVY, marginBottom: 3 },
    // `textAlign` has no effect in a block as wide as its longest line.
    documentBlock: { alignItems: 'flex-end', width: '36%' },
    documentName: { fontSize: 20, fontWeight: 700, color: NAVY, textAlign: 'right' },
    small: { fontSize: 9, color: GREY, marginTop: 2 },
    bold: { fontWeight: 700 },
    blocks: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
    block: { width: '48%' },
    blockTitle: { fontSize: 9, color: GREY, marginBottom: 3 },
    blockValue: { fontSize: 11, fontWeight: 700 },
    heading: { fontSize: 11, fontWeight: 700, color: NAVY, marginTop: 20, marginBottom: 6 },
    tableHead: { flexDirection: 'row', backgroundColor: NAVY, color: '#fff', padding: 7 },
    // A line of Arabic is taller than the figures beside it.
    tableRow: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 7,
      borderBottom: '1px solid #eee',
    },
    totals: { marginTop: 16, alignItems: 'flex-end' },
    total: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      width: '50%',
      paddingVertical: 2,
    },
    outcome: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      width: '50%',
      marginTop: 6,
      paddingVertical: 7,
      paddingHorizontal: 9,
      backgroundColor: NAVY,
      color: '#fff',
      borderRadius: 3,
      fontSize: 11,
      fontWeight: 700,
    },
    notes: { marginTop: 24, padding: 10, backgroundColor: '#f7f1e6', borderRadius: 4 },
    stampPlace: { position: 'absolute', top: 330, left: 0, right: 0, alignItems: 'center' },
    stamp: {
      fontSize: 54,
      fontWeight: 700,
      color: CORAL,
      opacity: 0.45,
      border: `4px solid ${CORAL}`,
      borderRadius: 6,
      paddingTop: 12,
      paddingBottom: 4,
      paddingHorizontal: 22,
      transform: 'rotate(-18deg)',
    },
    footer: {
      position: 'absolute',
      bottom: 28,
      left: 40,
      right: 40,
      fontSize: 8,
      color: GREY,
      textAlign: 'center',
    },
  });

/** What a template draws with. */
export type Kit = ReactPdfPrimitives & { styles: ReturnType<typeof createStyles> };

export interface Paper {
  letterhead: Letterhead;
  /** "Facture", "Reçu de paiement". */
  name: string;
  reference: string | null;
  /** Written across the page, for a paper that is worth nothing any more. */
  stamp: string | null;
  printedAt: string;
}

/** A page with the school at its head, and what it is about in `content`. */
export function buildPaper(
  primitives: ReactPdfPrimitives,
  { letterhead, name, reference, stamp, printedAt }: Paper,
  content: (kit: Kit) => ReactNode,
): React.ReactElement {
  const kit: Kit = { ...primitives, styles: createStyles(primitives) };
  const { Document, Page, View, Text, Image, styles } = kit;
  return (
    <Document title={[name, reference].filter(Boolean).join(' ')} author={letterhead.name}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.school}>
            {letterhead.logo ? <Image style={styles.logo} src={letterhead.logo} /> : null}
            <View style={styles.schoolText}>
              <Text style={styles.schoolName}>{letterhead.name}</Text>
              {letterhead.details.map((detail) => (
                <Text key={detail} style={styles.small}>
                  {detail}
                </Text>
              ))}
            </View>
          </View>
          <View style={styles.documentBlock}>
            <Text style={styles.documentName}>{name}</Text>
            {reference ? <Text style={styles.small}>{reference}</Text> : null}
          </View>
        </View>
        {content(kit)}
        {stamp ? (
          <View style={styles.stampPlace} fixed>
            <Text style={styles.stamp}>{stamp}</Text>
          </View>
        ) : null}
        <Text style={styles.footer} fixed>
          {`Document imprimé le ${printedAt} avec Klasso`}
        </Text>
      </Page>
    </Document>
  );
}

/** Whom a paper is for, or what it is about: a title, a value, and details under it. */
export function block(
  { View, Text, styles }: Kit,
  title: string,
  value: string,
  details: readonly string[] = [],
): React.ReactElement {
  return (
    <View style={styles.block}>
      <Text style={styles.blockTitle}>{title}</Text>
      <Text style={styles.blockValue}>{value}</Text>
      {details.map((detail) => (
        <Text key={detail} style={styles.small}>
          {detail}
        </Text>
      ))}
    </View>
  );
}
