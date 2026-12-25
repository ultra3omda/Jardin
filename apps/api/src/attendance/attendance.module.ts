import { Module } from '@nestjs/common';

import { NotificationsModule } from '../notifications/notifications.module';
import { AttendanceNoticesService } from './attendance-notices.service';
import { AttendanceRecorderService } from './attendance-recorder.service';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { ClassroomModule } from './classroom/classroom.module';

@Module({
  imports: [NotificationsModule, ClassroomModule],
  controllers: [AttendanceController],
  providers: [AttendanceService, AttendanceRecorderService, AttendanceNoticesService],
})
export class AttendanceModule {}
