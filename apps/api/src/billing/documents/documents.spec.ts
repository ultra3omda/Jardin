import { render } from '@react-email/render';
import { InvoiceStatus, Prisma, TenantType } from '@prisma/client';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import type { ReactPdfPrimitives } from '../../common/pdf/react-pdf';
import { buildInvoiceDocument } from '../templates/invoice-document';
import type { Letterhead } from '../templates/paper';
import { buildReceiptDocument } from '../templates/receipt-document';
import type { InvoiceOnPaper } from './billing-documents.service';
import { toInvoicePage } from './invoice-page';
import { toReceiptPage } from './receipt-page';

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
  Image: () => createElement('img'),
  StyleSheet: { create: (styles) => styles },
};

const SCHOOL: Letterhead = {
  name: 'École El Amal',
  details: ['12 rue des Jasmins, Sfax', '74 000 000', 'Matricule fiscal : 1234567A'],
  logo: null,
};
const PRINTED = {
  letterhead: SCHOOL,
  timeZone: 'Africa/Tunis',
  schoolType: TenantType.PRIMARY_SCHOOL,
  now: new Date('2026-10-10'),
};

const decimal = (value: number) => new Prisma.Decimal(value);

function payment(
  id: string,
  amount: number,
  paidAt: string,
  data: Partial<InvoiceOnPaper['payments'][number]> = {},
): InvoiceOnPaper['payments'][number] {
  return {
    id,
    invoiceId: 'i1',
    amount: decimal(amount),
    method: 'cash',
    reference: null,
    notes: null,
    paidAt: new Date(paidAt),
    recordedById: null,
    recordedAt: null,
    cashSessionId: null,
    externalRef: null,
    ...data,
  };
}

function invoice(data: Partial<InvoiceOnPaper> = {}): InvoiceOnPaper {
  return {
    id: 'i1',
    tenantId: 't1',
    number: '2026-000042',
    studentId: 's1',
    title: 'Cantine de janvier',
    amount: decimal(1450.5),
    currency: 'TND',
    status: InvoiceStatus.PENDING,
    dueDate: new Date('2026-10-20'),
    paidAt: null,
    notes: null,
    feeTypeId: null,
    externalRef: null,
    createdAt: new Date('2026-10-04T23:30:00.000Z'),
    updatedAt: new Date('2026-10-04T23:30:00.000Z'),
    items: [
      {
        id: 'l1',
        invoiceId: 'i1',
        label: 'Repas',
        quantity: 1,
        unitPrice: decimal(1450.5),
        amount: decimal(1450.5),
      },
    ],
    payments: [],
    student: {
      firstName: 'Lina',
      lastName: 'Ben Ali',
      class: { name: 'CP A' },
      parentRelations: [{ parent: { firstName: 'Sonia', lastName: 'Ben Ali' } }],
    },
    ...data,
  };
}

async function linesIn(document: React.ReactElement): Promise<string[]> {
  const markup = await render(document);
  return [...markup.matchAll(/<p>(.*?)<\/p>/g)].map(([, text]) =>
    (text ?? '').replaceAll('&#x27;', "'").replaceAll('\u00a0', ' '),
  );
}

const paperOf = (data: Partial<InvoiceOnPaper> = {}, printed = PRINTED) =>
  buildInvoiceDocument(primitives, toInvoicePage(invoice(data), printed));
const invoiceLines = (data: Partial<InvoiceOnPaper> = {}) => linesIn(paperOf(data));

const receiptLines = (
  payments: InvoiceOnPaper['payments'],
  paymentId: string,
  data: Partial<InvoiceOnPaper> = {},
) => {
  const row = invoice({ ...data, payments });
  const paid = payments.find(({ id }) => id === paymentId)!;
  return linesIn(buildReceiptDocument(primitives, toReceiptPage(row, paid, PRINTED)));
};

describe('the printed invoice', () => {
  it('says which school, which invoice, and for whom', async () => {
    const lines = await invoiceLines();

    expect(lines).toEqual(
      expect.arrayContaining([
        'École El Amal',
        ...SCHOOL.details,
        'N° 2026-000042',
        'Lina Ben Ali',
        'Classe : CP A',
        'Parent : Sonia Ben Ali',
        'Cantine de janvier',
      ]),
    );
  });

  it('shows the logo of the school when it has one', async () => {
    const printed = { ...PRINTED, letterhead: { ...SCHOOL, logo: Buffer.from('logo') } };
    expect(await render(paperOf({}, printed))).toContain('<img');
    expect(await render(paperOf())).not.toContain('<img');
  });

  it('does not bill the school itself when the invoice is for no pupil', async () => {
    const lines = await invoiceLines({ studentId: null, student: null });
    expect(lines).not.toContain('Facturé à');
    expect(lines).not.toContain('Établissement');
  });

  it('dates it with the day it was at the school', async () => {
    const lines = await invoiceLines();
    expect(lines).toContain('Émise le 05/10/2026');
    expect(lines).toContain('Échéance le 20/10/2026');
  });

  it('lists the payments received, and what is left', async () => {
    const lines = await invoiceLines({
      payments: [
        payment('p1', 200, '2026-10-06T10:00:00Z'),
        payment('p2', 250.25, '2026-10-07T10:00:00Z', { method: 'cheque', reference: '0001234' }),
      ],
    });

    const received = lines.slice(lines.indexOf('Paiements reçus'));
    expect(received).toEqual(
      expect.arrayContaining(['06/10/2026', 'Espèces', '200,000 TND', '07/10/2026', 'Chèque']),
    );
    // In the words of the site, where the family reads the same invoice.
    expect(received).toEqual(expect.arrayContaining(['Moyen de paiement', '0001234']));
    expect(received.slice(received.indexOf('Déjà payé')).slice(0, 4)).toEqual([
      'Déjà payé',
      '450,250 TND',
      'Reste à payer',
      '1 000,250 TND',
    ]);
    expect(lines).toContain('Payée en partie');
  });

  it('has its title and its amount for only line when it was kept without any', async () => {
    const lines = await invoiceLines({ items: [] });

    const first = lines.indexOf('Montant') + 1;
    expect(lines.slice(first, first + 6)).toEqual([
      'Cantine de janvier',
      '1',
      '1 450,500 TND',
      '1 450,500 TND',
      'Total',
      '1 450,500 TND',
    ]);
  });

  it('has no list of payments while none was received', async () => {
    expect(await invoiceLines()).not.toContain('Paiements reçus');
  });

  it('says that it is late, without hiding that a part was paid', async () => {
    const lines = await invoiceLines({
      dueDate: new Date('2026-10-09'),
      payments: [payment('p1', 200, '2026-10-06T10:00:00Z')],
    });
    expect(lines).toContain('Payée en partie, en retard');
  });

  it('asks for nothing once it is cancelled', async () => {
    const lines = await invoiceLines({ status: InvoiceStatus.CANCELLED });
    expect(lines).toContain('ANNULÉE');
    expect(lines).toContain("Facture annulée : aucun montant n'est dû");
    expect(lines).not.toContain('Reste à payer');
  });

  it('gives the day it was settled, when it is known', async () => {
    const paid = await invoiceLines({
      status: InvoiceStatus.PAID,
      paidAt: new Date('2026-10-07T23:30:00Z'),
      payments: [payment('p1', 1450.5, '2026-10-07T23:30:00Z')],
    });
    expect(paid).toContain('Payée le 08/10/2026');
    expect(paid).not.toContain('Reste à payer');

    // Marked paid in the past, without any payment written down.
    const byHand = await invoiceLines({ status: InvoiceStatus.PAID });
    expect(byHand).toContain('Payée');
    expect(byHand.join()).not.toContain('Payée le');
    expect(byHand).not.toContain('Paiements reçus');
  });

  it('prints each paragraph of its notes apart: one may be in French, the next in Arabic', async () => {
    const lines = await invoiceLines({ notes: 'Payable en deux fois.\n\nيُدفع على مرتين.' });

    const first = lines.indexOf('Notes') + 1;
    expect(lines.slice(first, first + 3)).toEqual([
      'Payable en deux fois.',
      ' ',
      'يُدفع على مرتين.',
    ]);
  });

  it('writes amounts with characters that the fonts of a PDF have', async () => {
    const markup = await render(paperOf());
    expect(markup).toContain('450,500');
    expect(markup).not.toMatch(/\u202f/);
  });
});

describe('the receipt of a payment', () => {
  const first = payment('p1', 200, '2026-10-06T10:00:00Z', {
    recordedAt: new Date('2026-10-06T10:00:00Z'),
  });

  it('says how much, how, when, and for what', async () => {
    const cheque = { ...first, method: 'cheque', reference: '0001234' };
    expect(await receiptLines([cheque], 'p1')).toEqual(
      expect.arrayContaining([
        'École El Amal',
        'Reçu de paiement',
        '200,000 TND',
        'Moyen de paiement',
        'Chèque n° 0001234',
        '06/10/2026',
        'Lina Ben Ali',
        'Classe : CP A',
        'Facture 2026-000042 : Cantine de janvier',
        'Reste à payer après ce paiement',
        '1 250,500 TND',
      ]),
    );
  });

  it('keeps saying what was left at that moment, whatever comes later', async () => {
    // Recorded the day after, for a transfer received the day before.
    const second = payment('p2', 1000, '2026-10-05T10:00:00Z', {
      recordedAt: new Date('2026-10-07T10:00:00Z'),
    });

    expect(await receiptLines([second, first], 'p1')).toContain('1 250,500 TND');
    expect(await receiptLines([second, first], 'p2')).toContain('250,500 TND');
  });

  it('takes payments of the past, whose moment is not known, in the order of their days', async () => {
    const past = [
      payment('p3', 50, '2026-10-06T11:00:00Z'),
      payment('p2', 200, '2026-10-06T11:00:00Z'),
      payment('p1', 1000, '2026-10-05T11:00:00Z'),
    ];

    expect(await receiptLines(past, 'p1')).toContain('450,500 TND');
    expect(await receiptLines(past, 'p2')).toContain('250,500 TND');
    expect(await receiptLines(past, 'p3')).toContain('200,500 TND');
  });

  it('asks for nothing when the invoice was cancelled since', async () => {
    const lines = await receiptLines([first], 'p1', { status: InvoiceStatus.CANCELLED });
    expect(lines).toContain('Cette facture a été annulée depuis.');
    expect(lines).not.toContain('Reste à payer après ce paiement');
  });

  it('gives the reference of a transfer', async () => {
    const transfer = { ...first, method: 'bank_transfer', reference: 'VIR-9' };
    expect(await receiptLines([transfer], 'p1')).toContain('Virement, référence VIR-9');
  });

  it('says that the invoice is settled by it', async () => {
    const lines = await receiptLines([payment('p1', 1450.5, '2026-10-06T10:00:00Z')], 'p1');
    expect(lines).toContain('Cette facture est soldée.');
    expect(lines).not.toContain('Reste à payer après ce paiement');
  });
});
