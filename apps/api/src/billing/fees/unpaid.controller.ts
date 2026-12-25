import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { getRequestMeta } from '../../auth/utils/request-meta.utils';
import {
  InstallmentIdsDto,
  InvoicedInstallmentsDto,
  ListUnpaidQueryDto,
  RemindersDto,
  UnpaidInstallmentDto,
} from './dto/unpaid.dto';
import { InstalmentInvoicesService } from './instalment-invoices.service';
import { UnpaidRemindersService } from './unpaid-reminders.service';
import { UnpaidService } from './unpaid.service';

/** G2 — What the families still owe: listed, invoiced, reminded (school management only). */
@ApiTags('billing-fees')
@ApiBearerAuth()
@Roles(UserRole.SCHOOL_ADMIN)
@Controller('billing')
export class UnpaidController {
  constructor(
    private readonly unpaid: UnpaidService,
    private readonly invoices: InstalmentInvoicesService,
    private readonly reminders: UnpaidRemindersService,
  ) {}

  @Get('unpaid')
  @ApiOperation({ summary: 'The instalments that are past due, or still to come' })
  @ApiOkResponse({ type: [UnpaidInstallmentDto] })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListUnpaidQueryDto,
  ): Promise<UnpaidInstallmentDto[]> {
    return this.unpaid.list(user, query);
  }

  @Post('installments/:id/invoice')
  @ApiOperation({ summary: 'Invoice one instalment' })
  invoiceOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<{ invoiceId: string }> {
    return this.invoices.invoiceOne(user, id, getRequestMeta(req));
  }

  @Post('unpaid/invoice')
  @HttpCode(200)
  @ApiOperation({ summary: 'Invoice a selection: one invoice per pupil and per due day' })
  @ApiOkResponse({ type: InvoicedInstallmentsDto })
  invoiceMany(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InstallmentIdsDto,
    @Req() req: Request,
  ): Promise<InvoicedInstallmentsDto> {
    return this.invoices.invoiceMany(user, dto.installmentIds, getRequestMeta(req));
  }

  @Post('unpaid/remind')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Remind the parents of what is past due',
    description:
      'One message per parent and pupil, sent after the answer, not twice within a day once it got to one of them. What was not invoiced is invoiced first.',
  })
  @ApiOkResponse({ type: RemindersDto })
  remind(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InstallmentIdsDto,
    @Req() req: Request,
  ): Promise<RemindersDto> {
    return this.reminders.remind(user, dto.installmentIds, getRequestMeta(req));
  }
}
