import { Global, Module } from '@nestjs/common';

import { AuthModule } from '../../auth/auth.module';
import { AuthCoreModule } from '../../auth/core/auth-core.module';
import { BulkAccountsService } from './bulk-accounts.service';
import { SchoolAccountsService } from './school-accounts.service';
import { WelcomeMailService } from './welcome-mail.service';

/**
 * Accounts a school opens for its people. @Global() because every way of adding
 * somebody — a form, a bulk import — must go through the same service.
 */
@Global()
@Module({
  imports: [AuthCoreModule, AuthModule],
  providers: [BulkAccountsService, SchoolAccountsService, WelcomeMailService],
  exports: [BulkAccountsService, SchoolAccountsService],
})
export class SchoolAccountsModule {}
