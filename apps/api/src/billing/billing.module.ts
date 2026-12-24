import { Module } from '@nestjs/common';

import { ClassroomModule } from '../attendance/classroom/classroom.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { FeesController } from './fees/fees.controller';
import { FeesService } from './fees/fees.service';
import { InvoiceChangesService } from './invoice-changes.service';
import { InvoicePaymentsService } from './invoice-payments.service';
import { InvoicePdfService } from './invoice-pdf.service';

/** V8 — Billing: Invoices & Payments. G2 — Référentiel de frais (Fees). */
@Module({
  imports: [ClassroomModule, NotificationsModule],
  controllers: [BillingController, FeesController],
  providers: [
    BillingService,
    InvoiceChangesService,
    InvoicePaymentsService,
    InvoicePdfService,
    FeesService,
  ],
  exports: [BillingService],
})
export class BillingModule {}
