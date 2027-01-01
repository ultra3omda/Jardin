import { render } from '@react-email/render';
import * as library from '@react-pdf/renderer';
import { TenantType, UserRole } from '@prisma/client';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { type ReactPdfPrimitives, withArabic } from '../../common/pdf/react-pdf';
import type { PayslipResponseDto } from '../dto/payslip.dto';
import { monthInWords, printedAmount, toPayslipPage, type PayslipContext } from '../payslip-page';
import { buildPayslipDocument, LEGAL_NOTICE } from './payslip-document';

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

const CONTEXT: PayslipContext = {
  schoolName: 'École Les Jasmins',
  schoolType: TenantType.PRIMARY_SCHOOL,
  timeZone: 'Africa/Tunis',
  employeeRole: UserRole.TEACHER,
};

const PAYSLIP: PayslipResponseDto = {
  id: 'p1',
  userId: 'u1',
  employeeName: 'Olfa Ben Ali',
  employeeActive: true,
  employeeHasAccess: true,
  period: '2026-10',
  baseSalary: '1200',
  grossSalary: '1350.5',
  totalDeductions: '80.125',
  netSalary: '1270.375',
  currency: 'TND',
  status: 'ISSUED',
  issuedAt: '2026-10-31T23:30:00.000Z',
  notes: 'Pour la direction',
  components: [
    { id: 'c1', label: 'Prime de rentrée', kind: 'EARNING', amount: '150.5' },
    { id: 'c2', label: 'Avance', kind: 'DEDUCTION', amount: '80.125' },
  ],
  cancelledVersions: [],
  createdAt: '2026-10-31T08:00:00.000Z',
  updatedAt: '2026-10-31T08:00:00.000Z',
};

const CANCELLED = {
  reason: 'Prime oubliée',
  cancelledAt: '2026-11-02T09:00:00.000Z',
  issuedAt: '2026-10-30T09:00:00.000Z',
  baseSalary: '1200',
  grossSalary: '1200',
  totalDeductions: '0',
  netSalary: '1200',
};

/** Every line of text of the page, in reading order; an empty cell counts. */
async function linesOf(
  payslip: Partial<PayslipResponseDto> = {},
  context: Partial<PayslipContext> = {},
): Promise<string[]> {
  const page = toPayslipPage({ ...PAYSLIP, ...payslip }, { ...CONTEXT, ...context });
  const markup = await render(buildPayslipDocument(primitives, page));
  return [...markup.matchAll(/<p>(.*?)<\/p>/g)].map(([, text = '']) =>
    text.replace(/&#x27;/g, "'"),
  );
}

const rowOf = (lines: string[], label: string): string[] =>
  lines.slice(lines.indexOf(label), lines.indexOf(label) + 3);

describe('the amounts of a payslip', () => {
  it('are written to the millime, with an ordinary space between the thousands', () => {
    expect(printedAmount('1200', 'TND')).toBe('1 200,000 TND');
    expect(printedAmount('950.5', 'TND')).toBe('950,500 TND');
    expect(printedAmount('9999999.999', 'TND')).toBe('9 999 999,999 TND');
    expect(printedAmount('-150.25', 'TND')).toBe('-150,250 TND');
    expect(printedAmount('0', 'TND')).toBe('0,000 TND');
  });
});

describe('the printed payslip', () => {
  it('names the school, the person, the month and the day it was issued at the school', async () => {
    const lines = await linesOf();

    expect(lines.slice(0, 3)).toEqual(['École Les Jasmins', 'Fiche de paie', 'octobre 2026']);
    expect(lines).toContain('Olfa Ben Ali');
    expect(lines).toContain('Personnel enseignant');
    // Half past eleven in the evening in UTC is already the next day in Tunis.
    expect(lines).toContain('Émise le 01/11/2026');
    expect(monthInWords('2027-02')).toBe('février 2027');
  });

  it('puts what is earned and what is deducted each in its column, then the totals', async () => {
    const lines = await linesOf();

    expect(rowOf(lines, 'Salaire de base')).toEqual(['Salaire de base', '1 200,000 TND', '']);
    expect(rowOf(lines, 'Prime de rentrée')).toEqual(['Prime de rentrée', '150,500 TND', '']);
    expect(rowOf(lines, 'Avance')).toEqual(['Avance', '', '80,125 TND']);
    expect(rowOf(lines, 'Totaux')).toEqual(['Totaux', '1 350,500 TND', '80,125 TND']);
    expect(rowOf(lines, 'Net à payer').slice(0, 2)).toEqual(['Net à payer', '1 270,375 TND']);
  });

  it('says that it does not replace the statutory declaration', async () => {
    expect(LEGAL_NOTICE).toMatch(/ne remplace pas la déclaration légale/);
    // Said so that it stays true when the school has entered these amounts itself.
    expect(LEGAL_NOTICE).toMatch(/Klasso ne calcule ni les cotisations CNSS ni l'impôt/);
    expect(await linesOf()).toContain(LEGAL_NOTICE);
  });

  it('never prints the notes of the direction', async () => {
    expect((await linesOf()).join()).not.toContain('Pour la direction');
  });

  it('says when it is not one to rely on', async () => {
    const draft = await linesOf({ status: 'DRAFT', issuedAt: null });
    const cancelled = await linesOf({ status: 'CANCELLED', cancelledVersions: [CANCELLED] });
    const issued = await linesOf();

    expect(draft).toContain("Brouillon : cette fiche n'est pas encore émise.");
    expect(draft.join()).not.toContain('Émise le');
    expect(cancelled).toContain('Cette fiche a été annulée le 02/11/2026 : Prime oubliée');
    expect(cancelled.join()).not.toContain('Remplace');
    expect(issued.join()).not.toMatch(/Brouillon|annulée/);
  });

  it('says which one it replaces', async () => {
    const lines = await linesOf({ cancelledVersions: [CANCELLED] });

    expect(lines).toContain('Remplace la fiche émise le 30/10/2026, annulée le 02/11/2026.');
  });

  it('speaks of an educational staff in a nursery school', async () => {
    const lines = await linesOf({}, { schoolType: TenantType.KINDERGARTEN });

    expect(lines).toContain('Personnel éducatif');
  });

  it('is accepted by the library, a name in Arabic included', async () => {
    const pdf = await withArabic(library as unknown as Parameters<typeof withArabic>[0]);
    const page = toPayslipPage({ ...PAYSLIP, employeeName: 'ألفة بن علي' }, CONTEXT);

    const file = await pdf.renderToBuffer(buildPayslipDocument(pdf, page));

    expect(file.subarray(0, 4).toString()).toBe('%PDF');
  });
});
