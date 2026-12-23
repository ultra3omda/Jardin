import { Module, OnApplicationBootstrap } from '@nestjs/common';

import { EmailModule } from '../common/email/email.module';
import { DnsModule } from '../dns/dns.module';
import { SchoolActivityController } from './activity/school-activity.controller';
import { SchoolActivityService } from './activity/school-activity.service';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';
import { DomainProvisioningService } from './domain-provisioning.service';
import { InviteTokensController } from './invite-tokens.controller';
import { InviteTokensService } from './invite-tokens.service';
import { PlatformAnalyticsController } from './platform-analytics.controller';
import { PlatformAnalyticsService } from './platform-analytics.service';
import { SchoolDirectorsService } from './school-directors.service';
import { SchoolInvitationsService } from './school-invitations.service';
import { TenantSummariesService } from './tenant-summaries.service';
import { TenantsController } from './tenants.controller';
import { TenantsService } from './tenants.service';

@Module({
  imports: [EmailModule, DnsModule],
  controllers: [
    InviteTokensController,
    TenantsController,
    AuditController,
    SchoolActivityController,
    PlatformAnalyticsController,
  ],
  providers: [
    InviteTokensService,
    SchoolInvitationsService,
    SchoolDirectorsService,
    TenantSummariesService,
    TenantsService,
    AuditService,
    SchoolActivityService,
    PlatformAnalyticsService,
    DomainProvisioningService,
  ],
  exports: [InviteTokensService, SchoolInvitationsService, SchoolDirectorsService, TenantsService],
})
export class AdminModule implements OnApplicationBootstrap {
  constructor(private readonly domains: DomainProvisioningService) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.domains.reconcilePending();
  }
}
