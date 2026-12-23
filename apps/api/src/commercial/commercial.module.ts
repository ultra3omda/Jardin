import { Module } from '@nestjs/common';

import { AdminModule } from '../admin/admin.module';
import { CommercialAgentsController } from './commercial-agents.controller';
import { CommercialAgentsService } from './commercial-agents.service';
import { CommercialController } from './commercial.controller';
import { CommercialService } from './commercial.service';
import { OrganizationAccessService } from './organization-access.service';
import { OrganizationContractsService } from './organization-contracts.service';

/**
 * GTM — Commercial back-office (rôle COMMERCIAL + SUPER_ADMIN).
 * Reuses the invitations of AdminModule, bound to the school they are written for.
 */
@Module({
  imports: [AdminModule],
  controllers: [CommercialController, CommercialAgentsController],
  providers: [
    CommercialService,
    CommercialAgentsService,
    OrganizationAccessService,
    OrganizationContractsService,
  ],
})
export class CommercialModule {}
