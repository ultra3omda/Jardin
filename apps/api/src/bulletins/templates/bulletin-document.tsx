import { formatDateTimeIn } from '@ecole-saas/shared';
import React from 'react';

// NOTE: `@react-pdf/renderer` v4 is pure ESM and cannot be statically imported
// from this CJS-compiled NestJS code. Primitives + StyleSheet are passed in by
// the caller (BulletinPdfService) after a dynamic import().

export interface BulletinSubjectEntry {
  subjectId: string;
  subjectName: string;
  /** Absent from the cards issued before coefficients were applied: they were not weighted. */
  coefficient?: number;
  grades: Array<{
    evalTitle: string;
    date: string;
    score: number;
    maxScore: number;
    scaledScore: number;
  }>;
  average: number | null;
}

export interface BulletinDocumentProps {
  schoolName: string;
  studentFirstName: string;
  studentLastName: string;
  studentClassroom: string;
  periodName: string;
  schoolYear: string;
  subjects: BulletinSubjectEntry[];
  overallAverage: number | null;
  generatedAt: string;
  /** Of the school: the date on the card is the one people there read. */
  timeZone: string;
  /** A card as it would be today, for the school only: it must not pass for the official one. */
  isPreview: boolean;
}

// Minimal structural typing of the @react-pdf/renderer primitives we use,
// so this file has no runtime dependency on the package.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Primitive = React.ComponentType<any>;
export interface ReactPdfPrimitives {
  Document: Primitive;
  Page: Primitive;
  View: Primitive;
  Text: Primitive;
  StyleSheet: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    create: <T extends Record<string, any>>(styles: T) => T;
  };
}

const PREVIEW_NOTICE = 'Aperçu, non émis';

function formatAverage(v: number | null): string {
  return v === null ? '—' : v.toFixed(2);
}

const e = React.createElement;

function createStyles({ StyleSheet }: ReactPdfPrimitives) {
  return StyleSheet.create({
    page: { padding: 36, fontFamily: 'Helvetica', fontSize: 10, color: '#1a1a1a' },
    preview: {
      marginBottom: 14,
      padding: 8,
      border: '1px solid #d4b800',
      backgroundColor: '#fff4cc',
      fontSize: 12,
      fontWeight: 700,
      textAlign: 'center',
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      borderBottom: '2px solid #1a1a1a',
      paddingBottom: 10,
      marginBottom: 20,
    },
    schoolName: { fontSize: 18, fontWeight: 700 },
    periodLabel: { fontSize: 12, color: '#555' },
    studentBlock: {
      marginBottom: 18,
      padding: 12,
      backgroundColor: '#f4f4f4',
      borderRadius: 4,
    },
    studentName: { fontSize: 14, fontWeight: 700, marginBottom: 4 },
    studentMeta: { fontSize: 10, color: '#555' },
    subjectsHeading: { fontSize: 13, fontWeight: 700, marginBottom: 10 },
    table: { width: '100%' },
    tableRowHeader: {
      flexDirection: 'row',
      backgroundColor: '#e9e9e9',
      padding: 6,
      borderBottom: '1px solid #ccc',
    },
    tableRow: {
      flexDirection: 'row',
      padding: 6,
      borderBottom: '1px solid #eee',
    },
    colSubject: { width: '30%' },
    colSubjectWide: { width: '40%' },
    colCoefficient: { width: '10%', textAlign: 'right' },
    colAvg: { width: '20%', textAlign: 'right' },
    colCount: { width: '20%', textAlign: 'right' },
    colDetails: { width: '20%', textAlign: 'right' },
    bold: { fontWeight: 700 },
    overallBlock: {
      marginTop: 24,
      padding: 14,
      backgroundColor: '#1a1a1a',
      color: '#fff',
      borderRadius: 4,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    overallLabel: { fontSize: 12 },
    overallValue: { fontSize: 20, fontWeight: 700 },
    footer: {
      position: 'absolute',
      bottom: 24,
      left: 36,
      right: 36,
      fontSize: 8,
      color: '#888',
      textAlign: 'center',
    },
    emptyNotice: {
      padding: 16,
      backgroundColor: '#fff4cc',
      border: '1px solid #d4b800',
      borderRadius: 4,
      marginTop: 12,
    },
  });
}

type Kit = ReactPdfPrimitives & { styles: ReturnType<typeof createStyles> };

function subjectsTable({ View, Text, styles }: Kit, subjects: BulletinSubjectEntry[]) {
  if (subjects.length === 0) {
    return e(
      View,
      { style: styles.emptyNotice },
      e(Text, null, 'Aucune note enregistrée pour cette période.'),
    );
  }
  const isWeighted = subjects.some((s) => s.coefficient !== undefined);
  const colSubject = isWeighted ? styles.colSubject : styles.colSubjectWide;
  return e(
    View,
    { style: styles.table },
    e(
      View,
      { style: styles.tableRowHeader },
      e(Text, { style: [colSubject, styles.bold] }, 'Matière'),
      isWeighted ? e(Text, { style: [styles.colCoefficient, styles.bold] }, 'Coef.') : null,
      e(Text, { style: [styles.colAvg, styles.bold] }, 'Moyenne /20'),
      e(Text, { style: [styles.colCount, styles.bold] }, 'Notes'),
      e(Text, { style: [styles.colDetails, styles.bold] }, 'Détails'),
    ),
    ...subjects.map((s) =>
      e(
        View,
        { key: s.subjectId, style: styles.tableRow },
        e(Text, { style: colSubject }, s.subjectName),
        isWeighted ? e(Text, { style: styles.colCoefficient }, String(s.coefficient ?? '—')) : null,
        e(Text, { style: [styles.colAvg, styles.bold] }, formatAverage(s.average)),
        e(Text, { style: styles.colCount }, String(s.grades.length)),
        e(
          Text,
          { style: styles.colDetails },
          s.grades.map((g) => g.scaledScore.toFixed(1)).join(' · '),
        ),
      ),
    ),
  );
}

function cardHeader({ View, Text, styles }: Kit, card: BulletinDocumentProps) {
  return [
    card.isPreview ? e(Text, { key: 'preview', style: styles.preview }, PREVIEW_NOTICE) : null,
    e(
      View,
      { key: 'header', style: styles.header },
      e(
        View,
        null,
        e(Text, { style: styles.schoolName }, card.schoolName),
        e(Text, { style: styles.periodLabel }, 'Bulletin scolaire'),
      ),
      e(
        View,
        null,
        e(Text, { style: styles.periodLabel }, `${card.periodName} — ${card.schoolYear}`),
      ),
    ),
    e(
      View,
      { key: 'student', style: styles.studentBlock },
      e(
        Text,
        { style: styles.studentName },
        `${card.studentLastName.toUpperCase()} ${card.studentFirstName}`,
      ),
      e(Text, { style: styles.studentMeta }, `Classe : ${card.studentClassroom}`),
    ),
  ];
}

function cardPage(kit: Kit, card: BulletinDocumentProps, index: number) {
  const { Page, View, Text, styles } = kit;
  const date = formatDateTimeIn(card.timeZone, new Date(card.generatedAt), 'fr');
  return e(
    Page,
    { key: index, size: 'A4', style: styles.page },
    ...cardHeader(kit, card),
    e(Text, { style: styles.subjectsHeading }, 'Résultats par matière'),
    subjectsTable(kit, card.subjects),
    e(
      View,
      { style: styles.overallBlock },
      e(Text, { style: styles.overallLabel }, 'Moyenne générale'),
      e(Text, { style: styles.overallValue }, `${formatAverage(card.overallAverage)} / 20`),
    ),
    e(
      Text,
      { style: styles.footer },
      `${card.isPreview ? `${PREVIEW_NOTICE} — ${date}` : `Émis le ${date}`} — Klasso`,
    ),
  );
}

function titleOf(cards: readonly BulletinDocumentProps[]): string {
  const [first] = cards;
  if (!first) return 'Bulletin';
  const term = `${first.periodName} ${first.schoolYear}`;
  return cards.length === 1
    ? `Bulletin ${first.studentLastName} ${first.studentFirstName} — ${term}`
    : `Bulletins — ${term}`;
}

/**
 * Build the React element tree of a bulletin PDF, one page per card.
 * Caller (BulletinPdfService) injects the @react-pdf/renderer primitives
 * after a runtime `await import('@react-pdf/renderer')`.
 */
export function buildBulletinDocument(
  primitives: ReactPdfPrimitives,
  cards: readonly BulletinDocumentProps[],
): React.ReactElement {
  const kit: Kit = { ...primitives, styles: createStyles(primitives) };
  return e(
    kit.Document,
    { title: titleOf(cards), author: cards[0]?.schoolName },
    ...cards.map((card, index) => cardPage(kit, card, index)),
  );
}
