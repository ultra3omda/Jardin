import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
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
  CreateExpenseDto,
  CreateSupplierDto,
  UpdateExpenseDto,
  UpdateSupplierDto,
} from './dto/cash-register.dto';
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
import { ExpensesService } from './expenses.service';

/** G1 — Caisse, dépenses, fournisseurs (SCHOOL_ADMIN / STAFF). */
@ApiTags('cash-register')
@ApiBearerAuth()
@Controller()
export class CashRegisterController {
  constructor(
    private readonly cash: CashRegisterService,
    private readonly exp: ExpensesService,
  ) {}

  // ─── Cash register ───────────────────────────────────────────────────────

  @Post('cash-register/open')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'Open the till. Answers 409 when one is open already' })
  open(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: OpenSessionDto,
    @Req() req: Request,
  ): Promise<OpenTillDto> {
    return this.cash.open(user, dto, getRequestMeta(req));
  }

  @Get('cash-register/current')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @Header(...JSON_BODY)
  @ApiOperation({ summary: 'The till that is open, with its lines; null when none is' })
  @ApiOkResponse({ type: OpenTillDto })
  async current(@CurrentUser() user: AuthenticatedUser): Promise<OpenTillDto | typeof JSON_NULL> {
    return (await this.cash.current(user)) ?? JSON_NULL;
  }

  @Post('cash-register/:id/movements')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'Write money that comes in or goes out of the open till' })
  move(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AddMovementDto,
  ): Promise<CashMovementDto> {
    return this.cash.addMovement(user, id, dto);
  }

  @Post('cash-register/:id/close')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'Close the till. A count that is not the one expected needs a note' })
  close(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CloseSessionDto,
    @Req() req: Request,
  ): Promise<ClosureDto> {
    return this.cash.close(user, id, dto, getRequestMeta(req));
  }

  @Get('cash-register/closures')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'The tills that were closed, latest first' })
  closures(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PageQueryDto,
  ): Promise<ClosurePageDto> {
    return this.cash.closures(user, query);
  }

  @Get('cash-register/closures/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'A closing with the lines of its day' })
  closure(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ClosureDetailDto> {
    return this.cash.closure(user, id);
  }

  // ─── Suppliers ───────────────────────────────────────────────────────────

  @Get('suppliers')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  suppliers(@CurrentUser() u: AuthenticatedUser) {
    return this.exp.listSuppliers(u.tenantId!);
  }

  @Post('suppliers')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  addSupplier(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateSupplierDto) {
    return this.exp.createSupplier(u.tenantId!, dto);
  }

  @Patch('suppliers/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  updSupplier(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateSupplierDto,
  ) {
    return this.exp.updateSupplier(u.tenantId!, id, dto);
  }

  @Delete('suppliers/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  delSupplier(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string) {
    return this.exp.deleteSupplier(u.tenantId!, id);
  }

  // ─── Expenses ────────────────────────────────────────────────────────────

  @Get('expenses')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  expenses(
    @CurrentUser() u: AuthenticatedUser,
    @Query('category') category?: string,
    @Query('supplierId') supplierId?: string,
  ) {
    return this.exp.listExpenses(u.tenantId!, { category, supplierId });
  }

  @Post('expenses')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  addExpense(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateExpenseDto) {
    return this.exp.createExpense(u.tenantId!, u.id, dto);
  }

  @Patch('expenses/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'Édite une dépense (métadonnées ; pas montant/méthode)' })
  updExpense(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.exp.updateExpense(u.tenantId!, id, dto);
  }

  @Delete('expenses/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'Supprime une dépense (bloquée si caisse clôturée liée)' })
  delExpense(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string) {
    return this.exp.deleteExpense(u.tenantId!, id);
  }
}
