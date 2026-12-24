import { Module } from '@nestjs/common';

import { StudentsBulkImportService } from '../students/students-bulk-import.service';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';

/**
 * Generic Excel/CSV import engine. Data-driven via the entity registry
 * (registry/index.ts): each importable module = one ImportEntity. Pupils go
 * through their own import. What these services need is @Global.
 */
@Module({
  controllers: [ImportsController],
  providers: [ImportsService, StudentsBulkImportService],
})
export class ImportsModule {}
