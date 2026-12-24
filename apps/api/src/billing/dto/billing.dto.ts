import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InvoiceStatus } from '@prisma/client';

export class InvoiceItemResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() invoiceId!: string;
  @ApiProperty() label!: string;
  @ApiProperty() quantity!: number;
  @ApiProperty() unitPrice!: number;
  @ApiProperty() amount!: number;
}

export class PaymentResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() invoiceId!: string;
  @ApiProperty() amount!: number;
  @ApiProperty() method!: string;
  @ApiPropertyOptional() reference?: string | null;
  @ApiProperty() paidAt!: Date;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'On one invoice, for the direction: the parents never read it',
  })
  notes?: string | null;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'On one invoice, for the direction. Unknown for what was recorded long ago',
  })
  recordedByName?: string | null;
  @ApiPropertyOptional({ description: 'On one invoice: whether this cash went into a till' })
  isInTill?: boolean;
}

export class InvoiceResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty({ type: String, nullable: true, example: '2026-000123' }) number!: string | null;
  @ApiPropertyOptional() studentId?: string | null;
  @ApiProperty({ type: String, nullable: true }) studentName!: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'The class the pupil is in today' })
  className!: string | null;
  @ApiProperty() title!: string;
  @ApiProperty() amount!: number;
  @ApiProperty({ description: 'What was received on it' }) paidAmount!: number;
  @ApiProperty({ description: 'What is left to pay' }) balance!: number;
  @ApiProperty() currency!: string;
  @ApiProperty({ enum: InvoiceStatus, description: 'Never OVERDUE: isOverdue says it' })
  status!: InvoiceStatus;
  @ApiProperty({ description: 'Something is left to pay and the due date is past' })
  isOverdue!: boolean;
  @ApiProperty() dueDate!: Date;
  @ApiPropertyOptional() paidAt?: Date | null;
  @ApiPropertyOptional() notes?: string | null;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
  @ApiPropertyOptional({ type: [InvoiceItemResponseDto] }) items?: InvoiceItemResponseDto[];
  @ApiPropertyOptional({ type: [PaymentResponseDto] }) payments?: PaymentResponseDto[];
}

/** The invoice once a payment is recorded on it. */
export class PaidInvoiceResponseDto extends InvoiceResponseDto {
  @ApiProperty({ description: 'Which of its payments was just recorded: they are sorted by day' })
  recordedPaymentId!: string;
}

export class ListInvoicesResponseDto {
  @ApiProperty({ type: [InvoiceResponseDto] })
  items!: InvoiceResponseDto[];
  @ApiProperty()
  total!: number;
  @ApiProperty()
  page!: number;
  @ApiProperty()
  pageSize!: number;
}

export class BillingDashboardStatsDto {
  @ApiProperty() totalBilled!: number;
  @ApiProperty() totalPaid!: number;
  @ApiProperty() totalPending!: number;
  @ApiProperty() totalOverdue!: number;
  @ApiProperty() overdueCount!: number;
  @ApiProperty() pendingCount!: number;
}
