import { ApiProperty } from '@nestjs/swagger';

export class OverviewDto {
  @ApiProperty() tenants!: number;
  @ApiProperty() users!: number;
  @ApiProperty() students!: number;
  @ApiProperty() pendingDemoRequests!: number;
  @ApiProperty() activeSubscriptions!: number;
  @ApiProperty({ description: 'What schools pay for the plans of today, brought to a month (TND)' })
  mrr!: number;
  @ApiProperty({ description: 'The same for a year (TND)' })
  arr!: number;
  @ApiProperty({ description: 'Devise du revenu' }) currency!: string;
}

export class GrowthPointDto {
  @ApiProperty({ description: 'Mois au format YYYY-MM' }) month!: string;
  @ApiProperty() newTenants!: number;
  @ApiProperty() cumulativeTenants!: number;
}

export class CategoryCountDto {
  @ApiProperty() label!: string;
  @ApiProperty() count!: number;
}

export class AnalyticsDto {
  @ApiProperty({ type: [GrowthPointDto] }) tenantGrowth!: GrowthPointDto[];
  @ApiProperty({ type: [CategoryCountDto] }) tenantsByType!: CategoryCountDto[];
  @ApiProperty({ type: [CategoryCountDto] }) tenantsByLocale!: CategoryCountDto[];
  @ApiProperty({ type: [CategoryCountDto] }) usersByRole!: CategoryCountDto[];
}
