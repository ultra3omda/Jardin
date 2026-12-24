import { Module } from '@nestjs/common';

import { ClassroomModule } from '../attendance/classroom/classroom.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ActivitiesController } from './activities.controller';
import { ActivitiesService } from './activities.service';
import { ActivityReportController } from './activity-report.controller';
import { ActivityReportNoticesService } from './activity-report-notices.service';
import { ActivityReportPdfService } from './activity-report-pdf.service';
import { ActivityReportService } from './activity-report.service';
import { ParticipationsService } from './participations.service';
import { ReportPhotosService } from './photos/report-photos.service';

/** T2b — Activités. G5 — rapports d'activité PDF. */
@Module({
  imports: [ClassroomModule, NotificationsModule],
  controllers: [ActivitiesController, ActivityReportController],
  providers: [
    ActivitiesService,
    ParticipationsService,
    ActivityReportService,
    ActivityReportNoticesService,
    ActivityReportPdfService,
    ReportPhotosService,
  ],
})
export class ActivitiesModule {}
