import { Global, Module } from '@nestjs/common';

import { AccountSessionsService } from './account-sessions.service';
import { AuthTrailService } from './auth-trail.service';
import { PasswordLinksService } from './password-links.service';
import { SessionRenewalService } from './session-renewal.service';

/**
 * Building blocks of identity that several feature modules need. @Global() so
 * they are available without importing AuthModule, which itself depends on
 * AdminModule.
 */
@Global()
@Module({
  providers: [
    AccountSessionsService,
    AuthTrailService,
    PasswordLinksService,
    SessionRenewalService,
  ],
  exports: [AccountSessionsService, AuthTrailService, PasswordLinksService, SessionRenewalService],
})
export class AuthCoreModule {}
