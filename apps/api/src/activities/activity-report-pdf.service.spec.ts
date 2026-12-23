import { inflateSync } from 'node:zlib';

import { render } from '@react-email/render';
import * as library from '@react-pdf/renderer';
import { describe, expect, it, vi } from 'vitest';

import { cameraNotes, heldSideways, JPEG, jpegWith, PNG } from '../../test/support/pictures';
import type { ReactPdfPrimitives } from '../common/pdf/react-pdf';
import { ActivityReportPdfService } from './activity-report-pdf.service';
import { toPrintable } from './photos/printable-photo';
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
  photos: [],
  photosLeftOut: 0,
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

/** The pictures of a document, and whether one is given a quarter turn to be drawn. */
function picturesOf(file: Buffer): { count: number; isTurned: boolean } {
  const objects = file.toString('latin1').split('endobj');
  const isPicture = (object: string) => object.includes('/Subtype /Image');
  const drawing = objects
    .filter((object) => object.includes('/FlateDecode') && !isPicture(object))
    .map((object) => /stream\n(.*)\nendstream/s.exec(object)?.[1] ?? '')
    .map((data) => inflateSync(Buffer.from(data, 'latin1')).toString('latin1'));
  return {
    count: objects.filter(isPicture).length,
    isTurned: drawing.some((page) => /^0 1 -1 0 .* cm$/m.test(page)),
  };
}

describe('ActivityReportPdfService', () => {
  it('writes the name of a pupil in Arabic', async () => {
    const file = await new ActivityReportPdfService().render({
      ...REPORT,
      participants: ['لينا بن علي'],
      participantCount: 1,
    });

    expect(arabicShownBy(file)).toContain(fromTheRight('لينا بن علي'));
  });

  it('prints the photos, those taken sideways too', async () => {
    const service = new ActivityReportPdfService();
    const sideways = await toPrintable(jpegWith(cameraNotes(heldSideways(6))), 10_000);

    const upright = await service.render({ ...REPORT, photos: [JPEG, JPEG] });
    const turned = await service.render({ ...REPORT, photos: [sideways?.file ?? JPEG] });
    const seeThrough = await service.render({ ...REPORT, photos: [PNG] });

    expect(picturesOf(upright)).toEqual({ count: 2, isTurned: false });
    expect(picturesOf(turned)).toEqual({ count: 1, isTurned: true });
    // The second one says how much each pixel lets through.
    expect(picturesOf(seeThrough).count).toBe(2);
  });

  it('says how many photos are only to be seen in Klasso', async () => {
    const [none, one, several] = await Promise.all([
      textOf({ photos: [JPEG] }),
      textOf({ photos: [JPEG], photosLeftOut: 1 }),
      textOf({ photosLeftOut: 3 }),
    ]);

    expect(none).not.toContain('Klasso :');
    expect(one).toContain('À voir aussi dans Klasso : 1 photo.');
    expect(several).toContain('À voir aussi dans Klasso : 3 photos.');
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
