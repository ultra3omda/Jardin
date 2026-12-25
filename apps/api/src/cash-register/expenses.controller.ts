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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { type AuthenticatedUser, CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import {
  CreateExpenseDto,
  ExpenseDto,
  ExpensePageDto,
  ExpenseQueryDto,
  UpdateExpenseDto,
} from './dto/expense.dto';
import { ExpensesService } from './expenses.service';

@ApiTags('expenses')
@ApiBearerAuth()
@Controller('expenses')
@Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  @ApiOperation({ summary: 'The expenses of the school, latest first, and their total' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ExpenseQueryDto,
  ): Promise<ExpensePageDto> {
    return this.expenses.list(user, query);
  }

  @Post()
  @ApiOperation({
    summary: 'Record an expense',
    description: 'In cash, it comes out of the open till, unless it was paid before that opened.',
  })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateExpenseDto,
    @Req() req: Request,
  ): Promise<ExpenseDto> {
    return this.expenses.create(user, dto, getRequestMeta(req));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change an expense, but not its amount nor its method' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateExpenseDto,
    @Req() req: Request,
  ): Promise<ExpenseDto> {
    return this.expenses.update(user, id, dto, getRequestMeta(req));
  }

  @Delete(':id')
  @Roles(UserRole.SCHOOL_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete an expense',
    description:
      'Its cash goes back into the till. Answers 409 when that till is closed and none is open.',
  })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.expenses.remove(user, id, getRequestMeta(req));
  }
}
