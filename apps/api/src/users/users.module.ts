import { Module } from '@nestjs/common';

import { AppointmentsModule } from '../appointments/appointments.module';
import { SchoolAccountsModule } from './accounts/school-accounts.module';
import { ExportService } from './export.service';
import { OwnAccountService } from './own-account.service';
import { SessionsService } from './sessions.service';
import { StaffController } from './staff.controller';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [AppointmentsModule, SchoolAccountsModule],
  controllers: [UsersController, StaffController],
  providers: [UsersService, OwnAccountService, SessionsService, ExportService],
  exports: [UsersService, SessionsService, ExportService],
})
export class UsersModule {}
