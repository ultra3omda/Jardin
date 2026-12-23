import { Global, Module } from '@nestjs/common';

import { PasswordLinksService } from './password-links.service';

/**
 * Building blocks of identity that several feature modules need. @Global() so
 * they are available without importing AuthModule, which itself depends on
 * AdminModule.
 */
@Global()
@Module({
  providers: [PasswordLinksService],
  exports: [PasswordLinksService],
})
export class AuthCoreModule {}
