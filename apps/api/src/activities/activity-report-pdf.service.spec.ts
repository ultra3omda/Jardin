import { inflateSync } from 'node:zlib';

import { render } from '@react-email/render';
import * as library from '@react-pdf/renderer';
import { describe, expect, it, vi } from 'vitest';

import type { ReactPdfPrimitives } from '../common/pdf/react-pdf';
import { ActivityReportPdfService } from './activity-report-pdf.service';
import {
  buildActivityReportDocument,
  type ActivityReportProps,
} from './templates/activity-report-document';

// The library is loaded by an `import()` that the test runner does not allow: given as it is.
vi.mock('../common/pdf/react-pdf', async (original) => {
  const shared = await original<typeof import('../common/pdf/react-pdf')>();
  const given = library as unknown as Parameters<typeof shared.withArabic>[0];
  return { ...shared, loadReactPdf: () => shared.withArabic(given) };
});

const REPORT = {
  schoolName: 'École Les Jasmins',
  activityName: 'Atelier peinture',
  date: '2026-10-15',
  title: 'Une belle matinée',
  summary: 'Les enfants ont peint avec les doigts.',
  photoUrls: [],
  participants: [],
  participantCount: 0,
};

/**
 * What a document shows in its Arabic font, from left to right. That font is the
 * only one with a table that gives the character of each glyph it draws.
 */
function arabicShownBy(file: Buffer): string {
  const parts = [...file.toString('latin1').matchAll(/stream\n(.*?)\nendstream/gs)].map(
    ([, data = '']) => inflateSync(Buffer.from(data, 'latin1')).toString('latin1'),
  );
  const table = parts.filter((part) => part.includes('beginbfchar')).join();
  const characters = new Map(
    [...table.matchAll(/<(\w{4})><(\w{4})>/g)].map(([, glyph, code = '']) => [
      glyph,
      String.fromCharCode(parseInt(code, 16)),
    ]),
  );
  const runs = parts.flatMap((part) => part.match(/\[<.*?\] TJ/g) ?? []);
  return runs
    .map((run) => (run.match(/\w{4}(?=\w*>)/g) ?? []).map((glyph) => characters.get(glyph)))
    .filter((glyphs) => glyphs.every(Boolean))
    .map((glyphs) => glyphs.join(''))
    .join('');
}

/** The words of a document, read from the same elements drawn as a web page. */
function textOf(props: Partial<ActivityReportProps>): Promise<string> {
  const page = {
    ...{ Document: 'main', Page: 'section', View: 'div', Text: 'p', Image: 'img' },
    StyleSheet: { create: () => ({}) },
  } as unknown as ReactPdfPrimitives;
  return render(buildActivityReportDocument(page, { ...REPORT, ...props }), { plainText: true });
}

const fromTheRight = (text: string): string => [...text].reverse().join('');

describe('ActivityReportPdfService', () => {
  it('writes the name of a pupil in Arabic', async () => {
    const file = await new ActivityReportPdfService().render({
      ...REPORT,
      participants: ['لينا بن علي'],
      participantCount: 1,
    });

    expect(arabicShownBy(file)).toContain(fromTheRight('لينا بن علي'));
  });

  it('says how many took part on the copy of a parent, which names only their child', async () => {
    const everyone = await textOf({
      participants: ['Lina Bouzid', 'Omar Ayari'],
      participantCount: 2,
    });
    const parents = await textOf({ participants: ['Lina Bouzid'], participantCount: 2 });

    expect(everyone).toContain('Participants (2)');
    expect(parents).toContain('2 participants, dont :');
    expect(parents).not.toContain('Omar');
  });
});
