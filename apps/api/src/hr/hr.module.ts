import { Module } from '@nestjs/common';

import { NotificationsModule } from '../notifications/notifications.module';
import { ContractsController } from './contracts.controller';
import { ContractsService } from './contracts.service';
import { SalaryStepsService } from './salary-steps.service';
import { HrNotices } from './hr-notices.service';
import { EmployeeFilesController } from './legal-files/employee-files.controller';
import { EmployeeFilesService } from './legal-files/employee-files.service';
import { EmployerProfileController } from './legal-files/employer-profile.controller';
import { EmployerProfileService } from './legal-files/employer-profile.service';
import { LeavesController } from './leaves.controller';
import { LeavesService } from './leaves.service';
import { PayrollController } from './payroll.controller';
import { PayrollService } from './payroll.service';
import { PayslipReader } from './payslip-reader.service';
import { PayslipSimulationController } from './simulation/payslip-simulation.controller';
import { PayslipSimulationService } from './simulation/payslip-simulation.service';

/**
 * T2c — RH / Paie. V1 : contrats. V2 : congés. V3 : fiches de paie.
 */
@Module({
  imports: [NotificationsModule],
  controllers: [
    ContractsController,
    EmployeeFilesController,
    EmployerProfileController,
    LeavesController,
    PayrollController,
    PayslipSimulationController,
  ],
  providers: [
    ContractsService,
    SalaryStepsService,
    EmployeeFilesService,
    EmployerProfileService,
    HrNotices,
    LeavesService,
    PayrollService,
    PayslipReader,
    PayslipSimulationService,
  ],
  exports: [HrNotices],
})
export class HrModule {}
