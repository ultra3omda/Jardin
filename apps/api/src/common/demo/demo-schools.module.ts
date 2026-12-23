import { Global, Module } from '@nestjs/common';

import { DemoSchoolsService } from './demo-schools.service';

/** @Global() because every channel that reaches people outside needs it. */
@Global()
@Module({
  providers: [DemoSchoolsService],
  exports: [DemoSchoolsService],
})
export class DemoSchoolsModule {}
