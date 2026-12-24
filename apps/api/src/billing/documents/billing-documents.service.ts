import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { type Prisma, UserRole } from '@prisma/client';

import { schoolOf } from '../../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { loadReactPdf } from '../../common/pdf/react-pdf';
import { PrismaService } from '../../common/prisma/prisma.service';
import { childrenOf } from '../../students/student-visibility';
import { INVOICE_DETAIL } from '../invoice-response';
import { buildInvoiceDocument } from '../templates/invoice-document';
import { buildReceiptDocument } from '../templates/receipt-document';
import { toInvoicePage } from './invoice-page';
import { LetterheadService } from './letterhead.service';
import type { Printing } from './printed';
import { toReceiptPage } from './receipt-page';

const NAME = { firstName: true, lastName: true } satisfies Prisma.UserSelect;

/** An invoice with the parent whom the school calls first. */
const ON_PAPER = {
  ...INVOICE_DETAIL,
  student: {
    select: {
      ...INVOICE_DETAIL.student.select,
      parentRelations: {
        where: { parent: { deletedAt: null } },
        orderBy: [{ isPrimaryContact: 'desc' }, { createdAt: 'asc' }],
        take: 1,
        select: { parent: { select: NAME } },
      },
    },
  },
} satisfies Prisma.InvoiceInclude;

export type InvoiceOnPaper = Prisma.InvoiceGetPayload<{ include: typeof ON_PAPER }>;

export interface PrintedPaper {
  fileName: string;
  file: Buffer;
}

/** The papers of an invoice: for the direction, and for the family it is addressed to. */
@Injectable()
export class BillingDocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly letterheads: LetterheadService,
  ) {}

  async invoice(user: AuthenticatedUser, id: string): Promise<PrintedPaper> {
    const invoice = await this.openedBy(user, id);
    const page = toInvoicePage(invoice, await this.printingFor(invoice.tenantId));
    const pdf = await loadReactPdf();
    return {
      fileName: `facture-${invoice.number ?? invoice.id}.pdf`,
      file: await pdf.renderToBuffer(buildInvoiceDocument(pdf, page)),
    };
  }

  async receipt(user: AuthenticatedUser, id: string, paymentId: string): Promise<PrintedPaper> {
    const invoice = await this.openedBy(user, id);
    const payment = invoice.payments.find((received) => received.id === paymentId);
    if (!payment) {
      throw new NotFoundException({
        code: 'PAYMENT_NOT_FOUND',
        message: 'Ce paiement est introuvable. Il a peut-être déjà été annulé.',
      });
    }
    const page = toReceiptPage(invoice, payment, await this.printingFor(invoice.tenantId));
    const pdf = await loadReactPdf();
    return {
      fileName: `recu-${invoice.number ?? invoice.id}.pdf`,
      file: await pdf.renderToBuffer(buildReceiptDocument(pdf, page)),
    };
  }

  /** The direction opens every invoice of its school, a parent those of their own children. */
  private async openedBy(user: AuthenticatedUser, id: string): Promise<InvoiceOnPaper> {
    const tenantId = schoolOf(user);
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      include: ON_PAPER,
    });
    if (!invoice) {
      throw new NotFoundException({
        code: 'INVOICE_NOT_FOUND',
        message: 'Cette facture est introuvable.',
      });
    }
    if (user.role === UserRole.PARENT && !(await this.isForChildOf(user.id, tenantId, id))) {
      throw new ForbiddenException({
        code: 'NOT_YOUR_INVOICE',
        message: "Cette facture n'est pas celle d'un de vos enfants.",
      });
    }
    return invoice;
  }

  private async isForChildOf(parentId: string, tenantId: string, id: string): Promise<boolean> {
    const where = { id, tenantId, student: childrenOf(parentId) };
    return (await this.prisma.invoice.count({ where })) > 0;
  }

  private async printingFor(tenantId: string): Promise<Printing> {
    return { ...(await this.letterheads.of(tenantId)), now: new Date() };
  }
}
