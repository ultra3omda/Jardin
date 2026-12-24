import { render } from '@react-email/render';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import type { ReactPdfPrimitives } from '../../common/pdf/react-pdf';
import { buildBulletinDocument, type BulletinDocumentProps } from './bulletin-document';

const box = (tag: string) =>
  function Box({ children }: { children?: ReactNode }) {
    return createElement(tag, null, children);
  };

/** Stands in for @react-pdf/renderer: same tree, printed as plain markup. */
const primitives: ReactPdfPrimitives = {
  Document: box('main'),
  Page: box('section'),
  View: box('div'),
  Text: box('p'),
  Image: box('img'),
  StyleSheet: { create: (styles) => styles },
};

const card = (props: Partial<BulletinDocumentProps>): BulletinDocumentProps => ({
  schoolName: 'École Demo',
  studentFirstName: 'Lina',
  studentLastName: 'Bouaziz',
  studentClassroom: 'CP-A',
  periodName: 'Trimestre 1',
  schoolYear: '2026-2027',
  subjects: [],
  overallAverage: null,
  generatedAt: '2026-12-12T23:30:00.000Z',
  timeZone: 'Africa/Tunis',
  isPreview: false,
  ...props,
});

/** Every line of text of the document, in reading order. */
async function linesOf(...cards: Partial<BulletinDocumentProps>[]): Promise<string[]> {
  const markup = await render(buildBulletinDocument(primitives, cards.map(card)));
  return [...markup.matchAll(/<p>(.*?)<\/p>/g)].map(([, text]) => text ?? '');
}

const grades = [
  { evalTitle: 'Contrôle', date: '2026-10-15', score: 16, maxScore: 20, scaledScore: 16 },
];

describe('the report card document', () => {
  it('shows the coefficient of each subject next to its average', async () => {
    const lines = await linesOf({
      subjects: [
        { subjectId: 's1', subjectName: 'Dessin', coefficient: 1, average: 6, grades },
        { subjectId: 's2', subjectName: 'Mathématiques', coefficient: 2.5, average: 16, grades },
      ],
      overallAverage: 13.14,
    });

    expect(lines).toContain('Coef.');
    expect(lines.slice(lines.indexOf('Dessin'), lines.indexOf('Dessin') + 3)).toEqual([
      'Dessin',
      '1',
      '6,00',
    ]);
    expect(lines.slice(lines.indexOf('Mathématiques')).slice(0, 3)).toEqual([
      'Mathématiques',
      '2,5',
      '16,00',
    ]);
    expect(lines).toContain('13,14 / 20');
  });

  // « 6 » marks right against « 16 · 16,5 » read as 616.
  it.each([
    ['with', 2],
    ['without', undefined],
  ])('keeps the marks apart from how many they are, %s a coefficient', async (_, coefficient) => {
    const cells: { text: string; width: number; paddingLeft: number }[] = [];
    const Text: ReactPdfPrimitives['Text'] = ({ style, children }) => {
      const { width = '0', paddingLeft = 0 } = Object.assign({}, ...[style].flat());
      cells.push({ text: String(children), width: parseFloat(width), paddingLeft });
      return null;
    };
    const subjects = [{ subjectId: 's1', subjectName: 'Dessin', coefficient, average: 6, grades }];

    await render(buildBulletinDocument({ ...primitives, Text }, [card({ subjects })]));

    const line = cells.slice(cells.findIndex(({ text }) => text === 'Dessin')).slice(0, 5);
    const columns = coefficient === undefined ? line.slice(0, 4) : line;
    expect(columns.at(-1)).toMatchObject({ text: '16', paddingLeft: expect.any(Number) });
    expect(columns.at(-1)!.paddingLeft).toBeGreaterThan(0);
    expect(columns.reduce((sum, { width }) => sum + width, 0)).toBe(100);
  });

  // A quarter of a point rounded to a tenth is no longer the mark on the pupil's paper.
  it('prints each mark as the teacher gave it, brought to 20', async () => {
    const given = [16, 12.25, 7.5, 28 / 3];
    const lines = await linesOf({
      subjects: [
        {
          subjectId: 's1',
          subjectName: 'Dessin',
          coefficient: 1,
          average: 11.27,
          grades: given.map((scaledScore) => ({ ...grades[0]!, scaledScore })),
        },
      ],
    });

    expect(lines).toContain('16 · 12,25 · 7,5 · 9,33');
  });

  it('prints a card issued before coefficients existed as it was, without the column', async () => {
    const lines = await linesOf({
      subjects: [{ subjectId: 's1', subjectName: 'Dessin', average: 6, grades }],
      overallAverage: 6,
    });

    expect(lines).not.toContain('Coef.');
    expect(lines.slice(lines.indexOf('Dessin')).slice(0, 2)).toEqual(['Dessin', '6,00']);
  });

  it('is dated with the day and hour of the school', async () => {
    expect((await linesOf({})).at(-1)).toBe('Émis le 13/12/2026 00:30 — Klasso');
  });

  it('cannot be taken for the official one before it is issued', async () => {
    const preview = await linesOf({ isPreview: true });

    expect(preview[0]).toBe('Aperçu, non émis');
    expect(preview.at(-1)).toContain('Aperçu, non émis');
    expect((await linesOf({})).join()).not.toContain('Aperçu');
  });

  // Beside Arabic, "2026-2027" would show as "2027-2026": the whole line reads from the right.
  it('keeps the school year out of the line of an Arabic term', async () => {
    const lines = await linesOf({ periodName: 'الثلاثي الأول' });

    expect(lines).toEqual(expect.arrayContaining(['الثلاثي الأول', '2026-2027']));
  });

  it('gives each pupil of a class a page of their own', async () => {
    const lines = await linesOf({ studentLastName: 'Aloui' }, { studentLastName: 'Chebbi' });

    expect(lines.filter((line) => line.endsWith(' Lina'))).toEqual(['ALOUI Lina', 'CHEBBI Lina']);
    expect(lines.filter((line) => line === 'Bulletin scolaire')).toHaveLength(2);
  });
});
