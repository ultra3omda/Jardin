import { Module } from '@nestjs/common';

import { ClassroomModule } from '../attendance/classroom/classroom.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { JournalNoticesService } from './journal-notices.service';
import { JournalWriterService } from './journal-writer.service';
import { JournalController } from './journal.controller';
import { JournalService } from './journal.service';

@Module({
  imports: [ClassroomModule, NotificationsModule],
  controllers: [JournalController],
  providers: [JournalService, JournalWriterService, JournalNoticesService],
})
export class JournalModule {}
