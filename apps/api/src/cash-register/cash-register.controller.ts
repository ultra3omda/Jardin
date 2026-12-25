import { Body, Controller, Get, Header, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { JSON_BODY, JSON_NULL } from '../common/http/json-null';
import { PageQueryDto } from '../student-health/shared/list-page';
import { CashRegisterService } from './cash-register.service';
import {
  AddMovementDto,
  CashMovementDto,
  CloseSessionDto,
  ClosureDetailDto,
  ClosureDto,
  ClosurePageDto,
  OpenSessionDto,
  OpenTillDto,
} from './dto/cash-session.dto';

/** The till of a school, for its direction and its office. */
@ApiTags('cash-register')
@ApiBearerAuth()
@Controller('cash-register')
@Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
export class CashRegisterController {
  constructor(private readonly cash: CashRegisterService) {}

  @Post('open')
  @ApiOperation({ summary: 'Open the till. Answers 409 when one is open already' })
  open(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: OpenSessionDto,
    @Req() req: Request,
  ): Promise<OpenTillDto> {
    return this.cash.open(user, dto, getRequestMeta(req));
  }

  @Get('current')
  @Header(...JSON_BODY)
  @ApiOperation({ summary: 'The till that is open, with its lines; null when none is' })
  @ApiOkResponse({ type: OpenTillDto })
  async current(@CurrentUser() user: AuthenticatedUser): Promise<OpenTillDto | typeof JSON_NULL> {
    return (await this.cash.current(user)) ?? JSON_NULL;
  }

  @Post(':id/movements')
  @ApiOperation({ summary: 'Write money that comes in or goes out of the open till' })
  move(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AddMovementDto,
  ): Promise<CashMovementDto> {
    return this.cash.addMovement(user, id, dto);
  }

  @Post(':id/close')
  @ApiOperation({ summary: 'Close the till. A count that is not the one expected needs a note' })
  close(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CloseSessionDto,
    @Req() req: Request,
  ): Promise<ClosureDto> {
    return this.cash.close(user, id, dto, getRequestMeta(req));
  }

  @Get('closures')
  @ApiOperation({ summary: 'The tills that were closed, latest first' })
  closures(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PageQueryDto,
  ): Promise<ClosurePageDto> {
    return this.cash.closures(user, query);
  }

  @Get('closures/:id')
  @ApiOperation({ summary: 'A closing with the lines of its day' })
  closure(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ClosureDetailDto> {
    return this.cash.closure(user, id);
  }
}
