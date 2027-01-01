import { Module } from '@nestjs/common';

import { NotificationsModule } from '../notifications/notifications.module';
import { ContractsController } from './contracts.controller';
import { ContractsService } from './contracts.service';
import { HrNotices } from './hr-notices.service';
import { LeavesController } from './leaves.controller';
import { LeavesService } from './leaves.service';
import { PayrollController } from './payroll.controller';
import { PayrollService } from './payroll.service';
import { PayslipReader } from './payslip-reader.service';

/**
 * T2c — RH / Paie. V1 : contrats. V2 : congés. V3 : fiches de paie.
 */
@Module({
  imports: [NotificationsModule],
  controllers: [ContractsController, LeavesController, PayrollController],
  providers: [ContractsService, HrNotices, LeavesService, PayrollService, PayslipReader],
  exports: [HrNotices],
})
export class HrModule {}
