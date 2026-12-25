import { ApiProperty } from '@nestjs/swagger';

export class FeeInvoiceDto {
  @ApiProperty() id!: string;
  @ApiProperty({ type: String, nullable: true, example: '2026-000121' }) number!: string | null;
  @ApiProperty() title!: string;
  @ApiProperty({ description: 'Nothing was received on it' }) canBeCancelled!: boolean;
}

export class OtherFeeDto {
  @ApiProperty() feeName!: string;
  @ApiProperty() amount!: number;
}

export class FeeInvoicesDto {
  @ApiProperty({ type: [FeeInvoiceDto], description: 'Those it is on, the first due first' })
  invoices!: FeeInvoiceDto[];
  @ApiProperty({
    type: [OtherFeeDto],
    description: 'What else is on those that can be cancelled: it would have to be invoiced again',
  })
  otherFees!: OtherFeeDto[];
  @ApiProperty() paidAmount!: number;
  @ApiProperty({
    description: 'What the fee can be lowered to, once those that can be cancelled are',
  })
  lowestAmount!: number;
  @ApiProperty({ description: 'A parent will read that they are cancelled' })
  parentsTold!: boolean;
}
