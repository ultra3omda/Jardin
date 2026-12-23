import { Global, Module } from '@nestjs/common';

import { AccountSessionsService } from './account-sessions.service';
import { PasswordLinksService } from './password-links.service';
import { SessionRenewalService } from './session-renewal.service';

/**
 * Building blocks of identity that several feature modules need. @Global() so
 * they are available without importing AuthModule, which itself depends on
 * AdminModule.
 */
@Global()
@Module({
  providers: [AccountSessionsService, PasswordLinksService, SessionRenewalService],
  exports: [AccountSessionsService, PasswordLinksService, SessionRenewalService],
})
export class AuthCoreModule {}
