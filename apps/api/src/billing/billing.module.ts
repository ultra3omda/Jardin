import { Module } from '@nestjs/common';

import { NotificationsModule } from '../notifications/notifications.module';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { FeesModule } from './fees/fees.module';
import { InvoicePdfService } from './invoice-pdf.service';

/** V8 — Billing: Invoices & Payments. G2 — Référentiel de frais (Fees). */
@Module({
  imports: [FeesModule, NotificationsModule],
  controllers: [BillingController],
  providers: [BillingService, InvoicePdfService],
  exports: [BillingService],
})
export class BillingModule {}
