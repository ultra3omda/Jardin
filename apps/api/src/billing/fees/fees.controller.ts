import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { getRequestMeta } from '../../auth/utils/request-meta.utils';
import {
  CreateFeeTypeDto,
  DeleteFeeTypeQueryDto,
  FeeTypeDto,
  UpdateFeeTypeDto,
} from './dto/fees.dto';
import { FeesService } from './fees.service';

/** G2 — The catalogue of fees (school management only). */
@ApiTags('billing-fees')
@ApiBearerAuth()
@Roles(UserRole.SCHOOL_ADMIN)
@Controller('billing/fee-types')
export class FeesController {
  constructor(private readonly fees: FeesService) {}

  @Get()
  @ApiOperation({ summary: 'The fees of the school, the latest year first' })
  @ApiOkResponse({ type: [FeeTypeDto] })
  list(@CurrentUser() user: AuthenticatedUser): Promise<FeeTypeDto[]> {
    return this.fees.list(user);
  }

  @Post()
  @ApiOperation({ summary: 'Add a fee' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateFeeTypeDto,
    @Req() req: Request,
  ): Promise<FeeTypeDto> {
    return this.fees.create(user, dto, getRequestMeta(req));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Rename a fee, change its price or stop giving it to pupils' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateFeeTypeDto,
    @Req() req: Request,
  ): Promise<FeeTypeDto> {
    return this.fees.update(user, id, dto, getRequestMeta(req));
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Delete a fee',
    description:
      '409 FEE_TYPE_ASSIGNED when pupils have it, unless `assignments=cancel` takes it back from them. 409 FEE_TYPE_INVOICED once a family was invoiced.',
  })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query() query: DeleteFeeTypeQueryDto,
    @Req() req: Request,
  ): Promise<void> {
    return this.fees.delete(user, id, query, getRequestMeta(req));
  }
}
