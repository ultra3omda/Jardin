import { StreamableFile } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { BillingController } from './billing.controller';
import type { BillingService } from './billing.service';
import type { BillingDocumentsService } from './documents/billing-documents.service';
import type { InvoiceChangesService } from './invoice-changes.service';
import type { InvoicePaymentsService } from './invoice-payments.service';

const PDF = Buffer.from('%PDF-1.7');
const DIRECTOR = { id: 'u1', tenantId: 't1', role: 'SCHOOL_ADMIN' } as AuthenticatedUser;

describe('BillingController', () => {
  it('returns its papers instead of writing them on the response, for what is said of them later', async () => {
    const documents = {
      invoice: async () => ({ name: 'facture-2026-000042', pdf: PDF }),
      receipt: async () => ({ name: 'recu-2026-000042', pdf: PDF }),
    };
    const controller = new BillingController(
      {} as BillingService,
      {} as InvoiceChangesService,
      {} as InvoicePaymentsService,
      documents as unknown as BillingDocumentsService,
    );

    const papers = [
      await controller.pdf(DIRECTOR, 'i1'),
      await controller.receipt(DIRECTOR, 'i1', 'p1'),
    ];

    expect(papers.map((paper) => paper instanceof StreamableFile)).toEqual([true, true]);
    expect(papers.map((paper) => paper.getHeaders())).toMatchObject([
      {
        type: 'application/pdf',
        length: PDF.length,
        disposition: expect.stringMatching(/^inline; filename="facture-2026-000042\.pdf"/),
      },
      {
        type: 'application/pdf',
        length: PDF.length,
        disposition: expect.stringMatching(/^inline; filename="recu-2026-000042\.pdf"/),
      },
    ]);
  });
});
