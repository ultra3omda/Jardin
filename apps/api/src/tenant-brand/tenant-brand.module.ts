import { Module } from '@nestjs/common';

import { ClassroomModule } from '../attendance/classroom/classroom.module';
import { TenantBrandController } from './tenant-brand.controller';
import { TenantBrandPublicController } from './tenant-brand.public.controller';
import { TenantBrandService } from './tenant-brand.service';

/**
 * Module bundling the admin + public branding controllers and the service.
 * PrismaService is @Global (PrismaModule).
 */
@Module({
  imports: [ClassroomModule],
  controllers: [TenantBrandController, TenantBrandPublicController],
  providers: [TenantBrandService],
  exports: [TenantBrandService],
})
export class TenantBrandModule {}
