import { Module } from '@nestjs/common';

import { ReportPhotosService } from '../activities/photos/report-photos.service';
import { ClassroomModule } from '../attendance/classroom/classroom.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { BillingDocumentsService } from './documents/billing-documents.service';
import { LetterheadService } from './documents/letterhead.service';
import { SchoolContactController } from './documents/school-contact.controller';
import { SchoolContactService } from './documents/school-contact.service';
import { FeesController } from './fees/fees.controller';
import { FeesService } from './fees/fees.service';
import { InvoiceChangesService } from './invoice-changes.service';
import { InvoicePaymentsService } from './invoice-payments.service';

/** V8 — Billing: Invoices & Payments. G2 — Référentiel de frais (Fees). */
@Module({
  imports: [ClassroomModule, NotificationsModule],
  controllers: [BillingController, FeesController, SchoolContactController],
  providers: [
    BillingDocumentsService,
    BillingService,
    InvoiceChangesService,
    InvoicePaymentsService,
    LetterheadService,
    ReportPhotosService,
    SchoolContactService,
    FeesService,
  ],
  exports: [BillingService],
})
export class BillingModule {}
