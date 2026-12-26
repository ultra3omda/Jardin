import { Module } from '@nestjs/common';

import { ClassroomModule } from '../attendance/classroom/classroom.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { BillingDocumentsService } from './documents/billing-documents.service';
import { LetterheadService } from './documents/letterhead.service';
import { SchoolContactController } from './documents/school-contact.controller';
import { SchoolContactService } from './documents/school-contact.service';
import { FeesModule } from './fees/fees.module';
import { InvoiceChangesService } from './invoice-changes.service';
import { InvoicePaymentsService } from './invoice-payments.service';

/** V8 — Billing: Invoices & Payments. G2 — Référentiel de frais (Fees). */
@Module({
  imports: [ClassroomModule, FeesModule, NotificationsModule],
  controllers: [BillingController, SchoolContactController],
  providers: [
    BillingDocumentsService,
    BillingService,
    InvoiceChangesService,
    InvoicePaymentsService,
    LetterheadService,
    SchoolContactService,
  ],
  exports: [BillingService],
})
export class BillingModule {}
