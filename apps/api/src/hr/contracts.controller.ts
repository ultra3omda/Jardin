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

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { ContractsService } from './contracts.service';
import {
  ChangeSalaryDto,
  CreateEmploymentContractDto,
  EmploymentContractResponseDto,
  EndContractDto,
  ListContractsQueryDto,
  ListContractsResponseDto,
  UpdateEmploymentContractDto,
} from './dto/employment-contract.dto';
import { SalaryStepsService } from './salary-steps.service';

/**
 * T2c V1 — Contrats de travail.
 * RBAC : SCHOOL_ADMIN/SUPER_ADMIN = CRUD complet. TEACHER/STAFF = lecture de
 * leurs propres contrats uniquement (filtrage forcé dans le service).
 */
@ApiTags('hr-contracts')
@ApiBearerAuth('access-token')
@Controller('hr/contracts')
export class ContractsController {
  constructor(
    private readonly service: ContractsService,
    private readonly salaries: SalaryStepsService,
  ) {}

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  @ApiOperation({ summary: 'List employment contracts (admins: all/by employee; employees: own)' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListContractsQueryDto,
  ): Promise<ListContractsResponseDto> {
    return this.service.list(query, user);
  }

  @Get(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<EmploymentContractResponseDto> {
    return this.service.getById(id, user);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateEmploymentContractDto,
    @Req() req: Request,
  ): Promise<EmploymentContractResponseDto> {
    return this.service.create(dto, { actor, meta: getRequestMeta(req) });
  }

  @Patch(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateEmploymentContractDto,
    @Req() req: Request,
  ): Promise<EmploymentContractResponseDto> {
    return this.service.update(id, dto, { actor, meta: getRequestMeta(req) });
  }

  @Post(':id/end')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({
    summary: 'End a contract on its last day, today or at its past term when none is given',
  })
  end(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: EndContractDto,
    @Req() req: Request,
  ): Promise<EmploymentContractResponseDto> {
    return this.service.end(id, dto, { actor, meta: getRequestMeta(req) });
  }

  @Post(':id/salary-steps')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Another salary from a day on; the same day again corrects its amount' })
  changeSalary(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ChangeSalaryDto,
    @Req() req: Request,
  ): Promise<EmploymentContractResponseDto> {
    return this.salaries.change(id, dto, { actor, meta: getRequestMeta(req) });
  }

  @Delete(':id/salary-steps/:stepId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Takes back a change of salary written by mistake' })
  removeSalaryStep(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Param('stepId') stepId: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.salaries.remove(id, stepId, { actor, meta: getRequestMeta(req) });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  remove(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.service.remove(id, { actor, meta: getRequestMeta(req) });
  }
}
