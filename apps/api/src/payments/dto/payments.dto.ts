import { ApiProperty } from '@nestjs/swagger';
import { BillingInterval, PaymentStatus, SubscriptionStatus } from '@prisma/client';
import { IsString, MaxLength } from 'class-validator';

export class CheckoutDto {
  @ApiProperty({ description: 'Subscription plan code', example: 'standard-monthly' })
  @IsString()
  @MaxLength(120)
  planCode!: string;
}

export class SubscriptionPlanDto {
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: BillingInterval }) interval!: BillingInterval;
  @ApiProperty({ description: 'For one pupil and one period' }) price!: number;
  @ApiProperty() currency!: string;
  @ApiProperty({ type: Number, nullable: true, description: 'Null when there is no limit' })
  maxStudents!: number | null;
}

export class CheckoutResponseDto {
  @ApiProperty() orderNumber!: string;
  @ApiProperty({ description: 'Hosted payment page URL — redirect the customer here' })
  redirectUrl!: string;
  @ApiProperty({ description: 'Pupils of today: those who left are not billed' })
  studentCount!: number;
  @ApiProperty({ description: 'Price of the plan for each of them' })
  amount!: number;
  @ApiProperty() currency!: string;
}

export class PaymentReturnResponseDto {
  @ApiProperty() orderNumber!: string;
  @ApiProperty({ enum: PaymentStatus }) status!: PaymentStatus;
}

export class SubscriptionResponseDto {
  @ApiProperty({ type: String, nullable: true }) id!: string | null;
  @ApiProperty({ type: String, nullable: true }) planCode!: string | null;
  @ApiProperty({ type: String, nullable: true }) planName!: string | null;
  @ApiProperty({
    enum: SubscriptionStatus,
    nullable: true,
    description: 'PAST_DUE once the time paid for is over; null when nothing was ever paid',
  })
  status!: SubscriptionStatus | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  currentPeriodEnd!: Date | null;
}
