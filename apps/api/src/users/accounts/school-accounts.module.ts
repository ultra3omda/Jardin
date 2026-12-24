import { Global, Module } from '@nestjs/common';

import { AppointmentsModule } from '../../appointments/appointments.module';
import { AuthModule } from '../../auth/auth.module';
import { AuthCoreModule } from '../../auth/core/auth-core.module';
import { BulkAccountsService } from './bulk-accounts.service';
import { NewAddressService } from './new-address.service';
import { SchoolAccountsService } from './school-accounts.service';
import { WelcomeMailService } from './welcome-mail.service';

/**
 * Accounts a school opens for its people. @Global() because every way of adding
 * somebody — a form, a bulk import — must go through the same service.
 */
@Global()
@Module({
  imports: [AppointmentsModule, AuthCoreModule, AuthModule],
  providers: [BulkAccountsService, NewAddressService, SchoolAccountsService, WelcomeMailService],
  exports: [BulkAccountsService, SchoolAccountsService],
})
export class SchoolAccountsModule {}
