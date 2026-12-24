import { Module } from '@nestjs/common';

import { NotificationsModule } from '../notifications/notifications.module';
import { AppointmentChanges } from './appointment-changes.service';
import { AppointmentNotices } from './appointment-notices.service';
import { AppointmentSlotsService } from './appointment-slots.service';
import { AppointmentViews } from './appointment-views.service';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { LeaverAppointments } from './leaver-appointments.service';

/** G6 — Rendez-vous parents. SMS (@Global) + fanout via NotificationsModule. */
@Module({
  imports: [NotificationsModule],
  controllers: [AppointmentsController],
  providers: [
    AppointmentsService,
    AppointmentSlotsService,
    AppointmentChanges,
    AppointmentViews,
    AppointmentNotices,
    LeaverAppointments,
  ],
  exports: [LeaverAppointments],
})
export class AppointmentsModule {}
