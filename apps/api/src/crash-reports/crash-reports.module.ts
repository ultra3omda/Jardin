import { Module } from '@nestjs/common';

import { CrashReportsController } from './crash-reports.controller';
import { CrashReportsService } from './crash-reports.service';

/** What breaks in the phone app, which has no error service of its own. */
@Module({
  controllers: [CrashReportsController],
  providers: [CrashReportsService],
})
export class CrashReportsModule {}
