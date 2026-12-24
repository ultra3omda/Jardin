import { PAYMENT_METHODS, type PaymentMethod } from '@ecole-saas/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

import { IsCalendarDay } from '../../attendance/classroom/calendar-day';
import { IsNotBlank } from '../../attendance/classroom/not-blank';
import { IsAmount } from '../../common/validation/is-amount';

export class RecordPaymentDto {
  @ApiProperty({ example: 175.5, description: 'To the millime, at most what is left to pay' })
  @IsAmount()
  amount!: number;

  @ApiProperty({ enum: PAYMENT_METHODS })
  @IsIn(PAYMENT_METHODS)
  method!: PaymentMethod;

  @ApiPropertyOptional({ example: '0001234', description: 'A cheque needs its number' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reference?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({
    example: '2026-10-05',
    description: 'The day it was paid: today unless told, never a day the school has not reached',
  })
  @IsOptional()
  @IsCalendarDay()
  paidOn?: string;
}

export class ReversePaymentDto {
  @ApiProperty({ example: 'Saisi sur la mauvaise facture', description: 'Kept in the journal' })
  @IsString()
  @IsNotBlank('Dites pourquoi ce paiement est annulé.')
  @MaxLength(300)
  reason!: string;
}
