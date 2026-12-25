import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  type StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { OpenedByLink } from '../auth/document-links/opened-by-link.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { pdfFile } from '../common/http/pdf-file';
import {
  BillingDashboardStatsDto,
  InvoiceResponseDto,
  ListInvoicesResponseDto,
  PaidInvoiceResponseDto,
} from './dto/billing.dto';
import { CreateInvoiceDto, UpdateInvoiceDto } from './dto/invoice-input.dto';
import { InvoiceQueryDto } from './dto/invoice-query.dto';
import { RecordPaymentDto, ReversePaymentDto } from './dto/payment.dto';
import { BillingService } from './billing.service';
import { BillingDocumentsService } from './documents/billing-documents.service';
import { InvoiceChangesService } from './invoice-changes.service';
import { InvoicePaymentsService } from './invoice-payments.service';

/** V8 — Billing / Invoices & Payments (SCHOOL_ADMIN). */
@ApiTags('billing')
@ApiBearerAuth()
@Controller('billing')
export class BillingController {
  constructor(
    private readonly service: BillingService,
    private readonly changes: InvoiceChangesService,
    private readonly payments: InvoicePaymentsService,
    private readonly documents: BillingDocumentsService,
  ) {}

  // NOTE: /stats must be declared BEFORE /:id routes to avoid NestJS routing ambiguity.

  @Get('stats')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Get billing dashboard statistics for the tenant' })
  @ApiResponse({ status: 200, type: BillingDashboardStatsDto })
  getStats(@CurrentUser() user: AuthenticatedUser): Promise<BillingDashboardStatsDto> {
    return this.service.getDashboardStats(user.tenantId!);
  }

  @Get('my-invoices')
  @Roles(UserRole.PARENT)
  @ApiOperation({
    summary: "Invoices for the connected parent's children (read-only)",
    description: 'What is left to pay first, the soonest due first, then the rest from the latest.',
  })
  @ApiResponse({ status: 200, type: ListInvoicesResponseDto })
  myInvoices(@CurrentUser() user: AuthenticatedUser): Promise<ListInvoicesResponseDto> {
    return this.service.myInvoices(user);
  }

  @Get('invoices')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary: 'List invoices, the latest first',
    description: 'By state, pupil name or number, class, and due date.',
  })
  @ApiResponse({ status: 200, type: ListInvoicesResponseDto })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: InvoiceQueryDto,
  ): Promise<ListInvoicesResponseDto> {
    return this.service.findAll(user.tenantId!, query);
  }

  @Post('invoices')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Create an invoice with line items' })
  @ApiResponse({ status: 201, type: InvoiceResponseDto })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateInvoiceDto,
    @Req() req: Request,
  ): Promise<InvoiceResponseDto> {
    return this.changes.create(user, dto, getRequestMeta(req));
  }

  @Get('invoices/:id')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Get a single invoice (with items, payments, student info)' })
  @ApiResponse({ status: 200, type: InvoiceResponseDto })
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<InvoiceResponseDto> {
    return this.service.findOne(user.tenantId!, id);
  }

  @Get('invoices/:id/pdf')
  @OpenedByLink()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.PARENT)
  @ApiOperation({
    summary: 'Download the invoice PDF (parents → own children only)',
  })
  @ApiResponse({ status: 200, description: 'application/pdf' })
  async pdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<StreamableFile> {
    const { pdf, name } = await this.documents.invoice(user, id);
    return pdfFile(pdf, name);
  }

  @Get('invoices/:id/payments/:paymentId/receipt/pdf')
  @OpenedByLink()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.PARENT)
  @ApiOperation({ summary: 'Download the receipt of a payment (parents → own children only)' })
  @ApiResponse({ status: 200, description: 'application/pdf' })
  async receipt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('paymentId') paymentId: string,
  ): Promise<StreamableFile> {
    const { pdf, name } = await this.documents.receipt(user, id, paymentId);
    return pdfFile(pdf, name);
  }

  @Patch('invoices/:id')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary: 'Move the due date of an invoice, or change its notes',
    description:
      'The state comes from the payments. An amount is corrected by cancelling and creating again.',
  })
  @ApiResponse({ status: 200, type: InvoiceResponseDto })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateInvoiceDto,
    @Req() req: Request,
  ): Promise<InvoiceResponseDto> {
    return this.changes.update(user, id, dto, getRequestMeta(req));
  }

  @Delete('invoices/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary: 'Cancel an invoice',
    description: 'Tells the parents and frees its instalments. Answers 409 when it has payments.',
  })
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.changes.cancel(user, id, getRequestMeta(req));
  }

  @Post('invoices/:id/payments')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary: 'Record a payment',
    description:
      'Cash enters the open till, unless it was received before that till opened. Answers 409 when the invoice is settled or cancelled, or when the same payment was recorded within ten seconds: `payment` then says which one.',
  })
  @ApiResponse({ status: 201, type: PaidInvoiceResponseDto })
  recordPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') invoiceId: string,
    @Body() dto: RecordPaymentDto,
    @Req() req: Request,
  ): Promise<PaidInvoiceResponseDto> {
    return this.payments.record(user, invoiceId, dto, getRequestMeta(req));
  }

  @Post('invoices/:id/payments/:paymentId/reversal')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary: 'Undo a payment entered by mistake',
    description:
      'The invoice, its instalments and the till follow. Answers 409 when its cash is in a closed till and none is open.',
  })
  @ApiResponse({ status: 200, type: InvoiceResponseDto })
  reversePayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') invoiceId: string,
    @Param('paymentId') paymentId: string,
    @Body() dto: ReversePaymentDto,
    @Req() req: Request,
  ): Promise<InvoiceResponseDto> {
    return this.payments.reverse(user, invoiceId, paymentId, dto, getRequestMeta(req));
  }
}
