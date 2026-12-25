import { Module } from '@nestjs/common';

import { ClassroomModule } from '../../attendance/classroom/classroom.module';
import { NotificationsModule } from '../../notifications/notifications.module';
import { AssignFeeService } from './assign-fee.service';
import { AssignmentChangesService } from './assignment-changes.service';
import { FeeAssignmentsController } from './fee-assignments.controller';
import { FeeAssignmentsService } from './fee-assignments.service';
import { FeeInvoicesService } from './fee-invoices.service';
import { FeesController } from './fees.controller';
import { FeesService } from './fees.service';
import { InstalmentInvoicesService } from './instalment-invoices.service';
import { ReminderMessagesService } from './reminder-messages.service';
import { TakeFeeBackService } from './take-fee-back.service';
import { UnpaidRemindersService } from './unpaid-reminders.service';
import { UnpaidController } from './unpaid.controller';
import { UnpaidService } from './unpaid.service';

/** G2 — Fees: the catalogue, who owes what, what is unpaid. */
@Module({
  imports: [ClassroomModule, NotificationsModule],
  controllers: [FeesController, FeeAssignmentsController, UnpaidController],
  providers: [
    AssignFeeService,
    AssignmentChangesService,
    FeeAssignmentsService,
    FeeInvoicesService,
    FeesService,
    InstalmentInvoicesService,
    ReminderMessagesService,
    TakeFeeBackService,
    UnpaidRemindersService,
    UnpaidService,
  ],
})
export class FeesModule {}
