import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { DocumentLinksController } from './document-links.controller';
import { DocumentLinksService } from './document-links.service';

/** @Global() because the guards of every module read the links. */
@Global()
@Module({
  // Without a key: the service signs with its own.
  imports: [JwtModule.register({})],
  controllers: [DocumentLinksController],
  providers: [DocumentLinksService],
  exports: [DocumentLinksService],
})
export class DocumentLinksModule {}
