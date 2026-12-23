import React from 'react';

import type { ReactPdfPrimitives } from '../../common/pdf/react-pdf';

// NOTE: `@react-pdf/renderer` v4 is pure ESM and cannot be statically imported
// from this CJS-compiled NestJS code. Primitives are injected by the caller
// (ActivityReportPdfService) after a dynamic import(). Mirrors bulletin-document.

export interface ActivityReportProps {
  schoolName: string;
  activityName: string;
  /** As it is printed, or empty. */
  date: string;
  title: string;
  summary: string;
  /** The files themselves: the library must not fetch, nor open, anything on its own. */
  photos: Buffer[];
  /** Those of the report that could not be printed. */
  photosLeftOut: number;
  /** Those the reader may know the name of. */
  participants: string[];
  /** All those who took part. */
  participantCount: number;
}

function photosElsewhere(count: number): string {
  return `À voir aussi dans Klasso : ${count} photo${count > 1 ? 's' : ''}.`;
}

function participantsTitle(named: number, all: number): string {
  return named === all ? `Participants (${all})` : `${all} participants, dont :`;
}

/**
 * Build the React element tree for an activity report PDF.
 * Caller injects the @react-pdf/renderer primitives after a runtime import().
 */
export function buildActivityReportDocument(
  primitives: ReactPdfPrimitives,
  props: ActivityReportProps,
): React.ReactElement {
  const { Document, Page, View, Text, Image, StyleSheet } = primitives;
  const { schoolName, activityName, date, title, summary } = props;
  const { photos, photosLeftOut, participants, participantCount } = props;

  const styles = StyleSheet.create({
    page: { padding: 36, fontFamily: 'Helvetica', fontSize: 10, color: '#1a1a1a' },
    header: { marginBottom: 16, borderBottom: '2 solid #c1462f', paddingBottom: 8 },
    school: { fontSize: 9, color: '#6b6b6b' },
    activity: { fontSize: 18, fontFamily: 'Helvetica-Bold', marginTop: 2, color: '#1f3a5f' },
    date: { fontSize: 9, color: '#6b6b6b', marginTop: 2 },
    title: { fontSize: 13, fontFamily: 'Helvetica-Bold', marginTop: 12, marginBottom: 4 },
    summary: { fontSize: 10, lineHeight: 1.5, marginBottom: 12 },
    sectionTitle: {
      fontSize: 11,
      fontFamily: 'Helvetica-Bold',
      marginTop: 10,
      marginBottom: 6,
      color: '#1f3a5f',
    },
    photoGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    photo: { width: 160, height: 120, margin: 4, objectFit: 'cover', borderRadius: 4 },
    participant: { fontSize: 9, marginBottom: 2 },
    footer: { position: 'absolute', bottom: 24, left: 36, right: 36, fontSize: 8, color: '#9a9a9a' },
  });

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.school}>{schoolName}</Text>
          <Text style={styles.activity}>{activityName}</Text>
          {date ? <Text style={styles.date}>{date}</Text> : null}
        </View>

        <Text style={styles.title}>{title}</Text>
        <Text style={styles.summary}>{summary}</Text>

        {photos.length + photosLeftOut > 0 ? (
          <View>
            <Text style={styles.sectionTitle}>Photos</Text>
            <View style={styles.photoGrid}>
              {photos.map((file, i) => (
                <Image key={i} src={file} style={styles.photo} />
              ))}
            </View>
            {photosLeftOut > 0 ? (
              <Text style={styles.participant}>{photosElsewhere(photosLeftOut)}</Text>
            ) : null}
          </View>
        ) : null}

        {participants.length > 0 ? (
          <View>
            <Text style={styles.sectionTitle}>
              {participantsTitle(participants.length, participantCount)}
            </Text>
            {participants.map((name, i) => (
              <Text key={i} style={styles.participant}>
                • {name}
              </Text>
            ))}
          </View>
        ) : null}

        <Text style={styles.footer}>Généré par Klasso</Text>
      </Page>
    </Document>
  );
}
