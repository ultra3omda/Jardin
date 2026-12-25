import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { getRequestMeta } from '../../auth/utils/request-meta.utils';
import { AssignFeeService } from './assign-fee.service';
import { AssignmentChangesService } from './assignment-changes.service';
import { AssignedFeeDto, AssignFeeDto, FeeAssignmentPreviewDto } from './dto/assign-fee.dto';
import {
  ChangeFeeAssignmentDto,
  FeeAssignmentDto,
  FeeTakenBackDto,
  ListFeeAssignmentsQueryDto,
  ListFeeAssignmentsResponseDto,
  TakeFeeBackDto,
} from './dto/fee-assignments.dto';
import { FeeInvoicesDto } from './dto/fee-invoices.dto';
import { FeeAssignmentsService } from './fee-assignments.service';
import { FeeInvoicesService } from './fee-invoices.service';
import { TakeFeeBackService } from './take-fee-back.service';

/** G2 — Which pupils owe which fee (school management only). */
@ApiTags('billing-fees')
@ApiBearerAuth()
@Roles(UserRole.SCHOOL_ADMIN)
@Controller('billing/fee-assignments')
export class FeeAssignmentsController {
  constructor(
    private readonly assignments: FeeAssignmentsService,
    private readonly assignFee: AssignFeeService,
    private readonly changes: AssignmentChangesService,
    private readonly invoices: FeeInvoicesService,
    private readonly takingBack: TakeFeeBackService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Who owes which fee, by class, fee or pupil' })
  @ApiOkResponse({ type: ListFeeAssignmentsResponseDto })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListFeeAssignmentsQueryDto,
  ): Promise<ListFeeAssignmentsResponseDto> {
    return this.assignments.list(user, query);
  }

  @Post('preview')
  @HttpCode(200)
  @ApiOperation({ summary: 'Who would owe what, without writing anything' })
  @ApiOkResponse({ type: FeeAssignmentPreviewDto })
  preview(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AssignFeeDto,
  ): Promise<FeeAssignmentPreviewDto> {
    return this.assignFee.preview(user, dto);
  }

  @Post('bulk')
  @ApiOperation({
    summary: 'Give a fee to a class, a level, or some of their pupils',
    description:
      'All or nothing. Whoever has the fee already is skipped: send it again for the newcomers.',
  })
  @ApiCreatedResponse({ type: AssignedFeeDto })
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AssignFeeDto,
    @Req() req: Request,
  ): Promise<AssignedFeeDto> {
    return this.assignFee.assign(user, dto, getRequestMeta(req));
  }

  @Get(':id/invoices')
  @ApiOperation({ summary: 'What the invoices of a fee allow: to take it back, or to lower it' })
  @ApiOkResponse({ type: FeeInvoicesDto })
  readInvoices(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<FeeInvoicesDto> {
    return this.invoices.read(user, id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Change what a pupil owes for a fee, or give a discount',
    description:
      'Shared between the instalments that are neither invoiced nor paid. 409 FEE_AMOUNT_BELOW_INVOICED under what was invoiced, with the invoices that can be cancelled first and how low it can go then.',
  })
  @ApiOkResponse({ type: FeeAssignmentDto })
  change(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ChangeFeeAssignmentDto,
    @Req() req: Request,
  ): Promise<FeeAssignmentDto> {
    return this.changes.change(user, id, dto.totalAmount, getRequestMeta(req));
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Take a fee back from a pupil',
    description:
      '409 FEE_ASSIGNMENT_PAID once something was paid. 409 FEE_ASSIGNMENT_INVOICED while an invoice stands, unless `withInvoices` cancels it too.',
  })
  @ApiOkResponse({ type: FeeTakenBackDto })
  takeBack(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: TakeFeeBackDto,
    @Req() req: Request,
  ): Promise<FeeTakenBackDto> {
    return this.takingBack.takeBack(user, id, dto, getRequestMeta(req));
  }
}
