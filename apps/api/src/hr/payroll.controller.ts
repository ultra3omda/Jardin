import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { OpenedByLink } from '../auth/document-links/opened-by-link.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { PayrollService } from './payroll.service';
import { PayslipReader } from './payslip-reader.service';
import {
  AddPayslipComponentDto,
  CancelPayslipDto,
  GeneratePayslipDto,
  ListPayslipsQueryDto,
  ListPayslipsResponseDto,
  PayslipResponseDto,
} from './dto/payslip.dto';

/**
 * T2c V3 — Fiches de paie.
 * RBAC : SCHOOL_ADMIN/SUPER_ADMIN = CRUD complet + émission. TEACHER/STAFF =
 * lecture de leurs propres fiches émises uniquement (filtrage forcé dans le service).
 */
@ApiTags('hr-payroll')
@ApiBearerAuth('access-token')
@Controller('hr/payslips')
export class PayrollController {
  constructor(
    private readonly service: PayrollService,
    private readonly reader: PayslipReader,
  ) {}

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  @ApiOperation({
    summary: 'List payslips (admins: all/by employee/period; employees: own, once issued)',
  })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListPayslipsQueryDto,
  ): Promise<ListPayslipsResponseDto> {
    return this.reader.list(query, user);
  }

  @Get(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<PayslipResponseDto> {
    return this.reader.getById(id, user);
  }

  @Get(':id/pdf')
  @OpenedByLink()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'The payslip to print; employees: their own, once issued' })
  @ApiResponse({ status: 200, description: 'application/pdf' })
  async pdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<StreamableFile> {
    const { file, period } = await this.reader.print(id, user);
    return new StreamableFile(file, {
      type: 'application/pdf',
      disposition: `inline; filename="fiche-de-paie_${period}.pdf"`,
      length: file.length,
    });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Draft a payslip from the contract the employee has that month' })
  generate(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: GeneratePayslipDto,
    @Req() req: Request,
  ): Promise<PayslipResponseDto> {
    return this.service.generate(dto, { actor, meta: getRequestMeta(req) });
  }

  @Post(':id/components')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Add an earning/deduction component (DRAFT only) and recompute' })
  addComponent(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AddPayslipComponentDto,
    @Req() req: Request,
  ): Promise<PayslipResponseDto> {
    return this.service.addComponent(id, dto, { actor, meta: getRequestMeta(req) });
  }

  @Delete(':id/components/:componentId')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Remove a component (DRAFT only) and recompute' })
  removeComponent(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Param('componentId') componentId: string,
    @Req() req: Request,
  ): Promise<PayslipResponseDto> {
    return this.service.removeComponent(id, componentId, { actor, meta: getRequestMeta(req) });
  }

  @Post(':id/issue')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Issue a payslip (DRAFT → ISSUED); refused while the net is negative' })
  issue(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<PayslipResponseDto> {
    return this.service.issue(id, { actor, meta: getRequestMeta(req) });
  }

  @Post(':id/cancel')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Cancel an issued payslip; the month can then be generated again' })
  cancel(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CancelPayslipDto,
    @Req() req: Request,
  ): Promise<PayslipResponseDto> {
    return this.service.cancel(id, dto, { actor, meta: getRequestMeta(req) });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete a draft; an issued payslip is cancelled instead' })
  remove(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.service.remove(id, { actor, meta: getRequestMeta(req) });
  }
}
