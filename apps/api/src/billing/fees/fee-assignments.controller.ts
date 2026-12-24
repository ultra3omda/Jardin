import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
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
import { AssignedFeeDto, AssignFeeDto, FeeAssignmentPreviewDto } from './dto/assign-fee.dto';

/** G2 — Which pupils owe which fee (school management only). */
@ApiTags('billing-fees')
@ApiBearerAuth()
@Roles(UserRole.SCHOOL_ADMIN)
@Controller('billing/fee-assignments')
export class FeeAssignmentsController {
  constructor(private readonly assignFee: AssignFeeService) {}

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
    summary: 'Give a fee to a class or a level',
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
}
