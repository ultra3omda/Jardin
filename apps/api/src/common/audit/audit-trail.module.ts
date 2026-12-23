import { Global, Module } from '@nestjs/common';

import { AuditTrailService } from './audit-trail.service';

/** Global: every module that changes data records who did it. */
@Global()
@Module({
  providers: [AuditTrailService],
  exports: [AuditTrailService],
})
export class AuditTrailModule {}
