import { inflateSync } from 'node:zlib';

import * as library from '@react-pdf/renderer';
import { createElement as e, type ReactNode } from 'react';
import { beforeAll, describe, expect, it } from 'vitest';

import { withArabic, type ReactPdf } from './react-pdf';

let pdf: ReactPdf;

beforeAll(async () => {
  pdf = await withArabic(library as unknown as Parameters<typeof withArabic>[0]);
});

/**
 * Reads back what a page shows, from left to right: the page draws numbered
 * glyphs, and a table of its font gives the character of each one.
 */
async function shownBy(children: ReactNode, style?: object): Promise<string> {
  const page = e(pdf.Page, null, e(pdf.Text, { style }, children));
  const file = await pdf.renderToBuffer(e(pdf.Document, null, page));
  const parts = [...file.toString('latin1').matchAll(/stream\n(.*?)\nendstream/gs)].map(
    ([, data = '']) => inflateSync(Buffer.from(data, 'latin1')).toString('latin1'),
  );
  const tables = parts.filter((part) => part.includes('beginbfchar'));
  if (tables.length !== 1) throw new Error(`One font expected, ${tables.length} found`);
  const characters = new Map(
    [...tables.join().matchAll(/<(\w{4})><(\w{4})>/g)].map(([, glyph, code = '']) => [
      glyph,
      String.fromCharCode(parseInt(code, 16)),
    ]),
  );
  const drawn = parts.flatMap((part) => part.match(/\[<.*?\] TJ/g) ?? []);
  const glyphs = drawn.flatMap((run) => run.match(/\w{4}(?=\w*>)/g) ?? []);
  return glyphs.map((glyph) => characters.get(glyph)).join('');
}

/** The same characters as a page shows them, whose joiners are spaces without width. */
const fromTheRight = (text: string): string =>
  [...text.replaceAll('\u200D', ' ')].reverse().join('');

describe('Arabic in a PDF', () => {
  it.each([
    ['a name', 'محمد علي', 'محمد علي'],
    ['the same letter pair several times', 'الأمين الأمين', 'ا\uFEF7مين ا\uFEF7مين'],
    ['a joined pair', 'بلال بلال', 'ب\u200D\uFEFCل ب\u200D\uFEFCل'],
    ['letters that only Tunisian names use', 'ڨفصة', 'ڨفصة'],
  ])('shows %s whole', async (_, text, drawn) => {
    expect(await shownBy(text)).toBe(fromTheRight(drawn));
  });

  it.each([
    ['an emoji', 'محمد 🎉 علي', 'محمد  علي'],
    ['the narrow space of French numbers', '1\u202F234 دينار', '1 234 دينار'],
    ['an invisible mark of direction', '\u200Fمحمد', 'محمد'],
  ])('is not spoilt by %s', async (_, text, drawn) => {
    const shown = await shownBy(text);

    expect([...shown].sort()).toEqual([...drawn].sort());
  });

  it('keeps every letter next to a number', async () => {
    expect(await shownBy('الأول 15')).toBe(`15 ${fromTheRight('ا\uFEF7ول')}`);
  });

  it('keeps a French sentence around a name, in one font', async () => {
    const shown = await shownBy(['Élève : ', 'سلام', ' (CM', 1, ')'], {
      fontFamily: 'Helvetica-Bold',
    });

    expect(shown).toBe(`Élève : ${fromTheRight('س\u200D\uFEFCم')} (CM1)`);
  });
});

describe('the style of an Arabic text', () => {
  /** The element our `Text` turns into. */
  const drawnWith = (text: string, style?: object | object[]) =>
    (pdf.Text as unknown as (props: object) => { props: { style?: object } })({
      style,
      children: text,
    }).props.style;

  it('is that of the template, in the Arabic font', () => {
    expect(drawnWith('Élève : لينا', { fontSize: 14, fontStyle: 'italic' })).toEqual({
      fontSize: 14,
      fontStyle: 'normal',
      fontFamily: 'Klasso Arabic',
    });
  });

  it.each([[{ fontFamily: 'Helvetica-Bold' }], [{ fontWeight: 700 }], [{ fontWeight: 'bold' }]])(
    'stays bold with %j',
    (style) => {
      expect(drawnWith('لينا', [{ fontSize: 9 }, style])).toMatchObject({ fontWeight: 700 });
    },
  );

  it('reads from the right without leaving its column', () => {
    expect(drawnWith('لينا')).toMatchObject({ direction: 'rtl', textAlign: 'left' });
    expect(drawnWith('لينا', { textAlign: 'right' })).toMatchObject({ textAlign: 'right' });
  });

  it('changes nothing for a text without Arabic', () => {
    const style = { fontFamily: 'Helvetica-Bold' };

    expect(drawnWith('Lina Trabelsi', style)).toBe(style);
  });
});
