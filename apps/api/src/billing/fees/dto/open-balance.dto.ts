import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

/** What to do with what a pupil owes when they leave: take back what is to come, or keep it all. */
export const OPEN_BALANCE_CHOICES = ['cancel', 'keep'] as const;
export type OpenBalanceChoice = (typeof OPEN_BALANCE_CHOICES)[number];

export class DeleteStudentQueryDto {
  @ApiPropertyOptional({
    enum: OPEN_BALANCE_CHOICES,
    description:
      'Needed when the pupil owes something: `cancel` takes back what is neither invoiced nor due yet, `keep` leaves the whole debt',
  })
  @IsOptional()
  @IsIn(OPEN_BALANCE_CHOICES)
  openBalance?: OpenBalanceChoice;
}
