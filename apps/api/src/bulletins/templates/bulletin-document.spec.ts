import { render } from '@react-email/render';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import {
  buildBulletinDocument,
  type BulletinDocumentProps,
  type ReactPdfPrimitives,
} from './bulletin-document';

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
  StyleSheet: { create: (styles) => styles },
};

/** Every line of text of the document, in reading order. */
async function linesOf(props: Partial<BulletinDocumentProps>): Promise<string[]> {
  const markup = await render(
    buildBulletinDocument(primitives, {
      schoolName: 'École Demo',
      studentFirstName: 'Lina',
      studentLastName: 'Bouaziz',
      studentClassroom: 'CP-A',
      periodName: 'Trimestre 1',
      schoolYear: '2026-2027',
      subjects: [],
      overallAverage: null,
      generatedAt: '2026-12-12T09:30:00.000Z',
      ...props,
    }),
  );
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
      '6.00',
    ]);
    expect(lines.slice(lines.indexOf('Mathématiques')).slice(0, 3)).toEqual([
      'Mathématiques',
      '2.5',
      '16.00',
    ]);
    expect(lines).toContain('13.14 / 20');
  });

  it('prints a card issued before coefficients existed as it was, without the column', async () => {
    const lines = await linesOf({
      subjects: [{ subjectId: 's1', subjectName: 'Dessin', average: 6, grades }],
      overallAverage: 6,
    });

    expect(lines).not.toContain('Coef.');
    expect(lines.slice(lines.indexOf('Dessin')).slice(0, 2)).toEqual(['Dessin', '6.00']);
  });
});
