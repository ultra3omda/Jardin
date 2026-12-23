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
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { type Prisma, UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { TEACHER_NOT_FOUND } from '../classes/teacher-check';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { ParentLinksService } from '../parent-relations/parent-links.service';
import type { SchoolAccountRole } from './accounts/school-account.roles';
import {
  type CreatedSchoolAccount,
  type SchoolAccount,
  type SchoolAccountChanges,
  SchoolAccountsService,
} from './accounts/school-accounts.service';
import {
  CreateTeacherDto,
  UpdateTeacherDto,
  CreateParentDto,
  UpdateParentDto,
  CreateStaffDto,
  UpdateStaffDto,
  StaffUserResponseDto,
  ListStaffResponseDto,
  SetTeacherSubjectsDto,
  TeacherSubjectDto,
} from './dto/staff.dto';
import { replaceSubjects, subjectsOf } from './teacher-subjects';

const INCLUDE_INACTIVE_QUERY = {
  name: 'includeInactive',
  required: false,
  enum: ['true', 'false'],
  description: 'Also list the closed accounts (their deletedAt is set).',
};

const ADDRESS_CONFLICT =
  'EMAIL_ALREADY_USED, or ACCOUNT_DEACTIVATED with the accountId and role to reopen';

function tenantOf(user: AuthenticatedUser): string {
  if (!user.tenantId) throw new ForbiddenException('TENANT_REQUIRED');
  return user.tenantId;
}

@ApiTags('staff')
@ApiBearerAuth('access-token')
@Controller('users')
export class StaffController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: SchoolAccountsService,
    private readonly parentLinks: ParentLinksService,
    private readonly audit: AuditTrailService,
  ) {}

  // ── Teachers ──────────────────────────────────────────────────────────────

  @Get('teachers')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'List teachers for the tenant (V9)' })
  @ApiQuery(INCLUDE_INACTIVE_QUERY)
  async listTeachers(
    @CurrentUser() user: AuthenticatedUser,
    @Query('includeInactive') includeInactive?: string,
  ): Promise<ListStaffResponseDto> {
    return this.list(user, UserRole.TEACHER, includeInactive);
  }

  @Post('teachers')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a teacher account (V9)' })
  @ApiConflictResponse({ description: ADDRESS_CONFLICT })
  async createTeacher(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTeacherDto,
    @Req() req: Request,
  ): Promise<StaffUserResponseDto> {
    return this.open(user, UserRole.TEACHER, dto, req);
  }

  @Patch('teachers/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update a teacher (V9)' })
  async updateTeacher(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateTeacherDto,
    @Req() req: Request,
  ): Promise<StaffUserResponseDto> {
    return this.change(user, UserRole.TEACHER, id, dto, req);
  }

  @Delete('teachers/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Soft-delete a teacher (V9)' })
  async deleteTeacher(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.accounts.deactivate(tenantOf(user), UserRole.TEACHER, id);
  }

  // ── Staff (T2c V1) ──────────────────────────────────────────────────────────

  @Get('staff')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'List staff (non-teaching employees) for the tenant (T2c)' })
  @ApiQuery(INCLUDE_INACTIVE_QUERY)
  async listStaff(
    @CurrentUser() user: AuthenticatedUser,
    @Query('includeInactive') includeInactive?: string,
  ): Promise<ListStaffResponseDto> {
    return this.list(user, UserRole.STAFF, includeInactive);
  }

  @Post('staff')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a staff account (T2c)' })
  @ApiConflictResponse({ description: ADDRESS_CONFLICT })
  async createStaff(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateStaffDto,
    @Req() req: Request,
  ): Promise<StaffUserResponseDto> {
    return this.open(user, UserRole.STAFF, dto, req);
  }

  @Patch('staff/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update a staff member (T2c)' })
  async updateStaff(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateStaffDto,
    @Req() req: Request,
  ): Promise<StaffUserResponseDto> {
    return this.change(user, UserRole.STAFF, id, dto, req);
  }

  @Delete('staff/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Soft-delete a staff member (T2c)' })
  async deleteStaff(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<void> {
    await this.accounts.deactivate(tenantOf(user), UserRole.STAFF, id);
  }

  // ── Parents ───────────────────────────────────────────────────────────────

  @Get('parents')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'List parent accounts for the tenant (V9)' })
  @ApiQuery(INCLUDE_INACTIVE_QUERY)
  async listParents(
    @CurrentUser() user: AuthenticatedUser,
    @Query('includeInactive') includeInactive?: string,
  ): Promise<ListStaffResponseDto> {
    return this.list(user, UserRole.PARENT, includeInactive);
  }

  @Post('parents')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({
    summary: 'Create a parent account (V9), linked to the children whose file names this address',
  })
  @ApiConflictResponse({ description: ADDRESS_CONFLICT })
  async createParent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateParentDto,
    @Req() req: Request,
  ): Promise<StaffUserResponseDto> {
    const account = await this.open(user, UserRole.PARENT, dto, req);
    await this.linkChildren(user, account, req);
    return account;
  }

  @Patch('parents/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update a parent, or reopen their account with isActive' })
  async updateParent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateParentDto,
    @Req() req: Request,
  ): Promise<StaffUserResponseDto> {
    const account = await this.change(user, UserRole.PARENT, id, dto, req);
    if (dto.isActive) await this.linkChildren(user, account, req);
    return account;
  }

  @Delete('parents/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Close a parent account' })
  async deleteParent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.accounts.deactivate(tenantOf(user), UserRole.PARENT, id);
  }

  // ── Teacher ↔ Subjects (affectations) ───────────────────────────────────────

  @Get('teachers/:id/subjects')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'List subjects a teacher is assigned to teach' })
  async listTeacherSubjects(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') teacherId: string,
  ): Promise<{ items: TeacherSubjectDto[] }> {
    const tenantId = tenantOf(user);
    await this.assertTeacher(teacherId, tenantId);
    return { items: await subjectsOf(this.prisma, { tenantId, teacherUserId: teacherId }) };
  }

  @Patch('teachers/:id/subjects')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: "Replace the full set of a teacher's subjects" })
  async setTeacherSubjects(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') teacherId: string,
    @Body() dto: SetTeacherSubjectsDto,
    @Req() req: Request,
  ): Promise<{ items: TeacherSubjectDto[] }> {
    const teacher = { tenantId: tenantOf(user), teacherUserId: teacherId };
    await this.assertTeacher(teacherId, teacher.tenantId);
    return this.prisma.$transaction(async (tx) => {
      const changes = await replaceSubjects(tx, teacher, dto.subjectIds);
      if (changes) {
        await this.trace('users.subjects_changed', { accountId: teacherId, ...changes }, user, req, tx);
      }
      return { items: await subjectsOf(tx, teacher) };
    });
  }

  private async open(
    user: AuthenticatedUser,
    role: SchoolAccountRole,
    dto: CreateTeacherDto | CreateStaffDto | CreateParentDto,
    req: Request,
  ): Promise<CreatedSchoolAccount> {
    const account = await this.accounts.create(tenantOf(user), { ...dto, role });
    await this.trace('users.account_opened', { accountId: account.id, role }, user, req);
    return account;
  }

  /** `SchoolAccountsService` traces who closes and reopens; this adds who renames. */
  private async change(
    user: AuthenticatedUser,
    role: SchoolAccountRole,
    id: string,
    dto: SchoolAccountChanges,
    req: Request,
  ): Promise<SchoolAccount> {
    const before = await this.prisma.user.findFirst({
      where: { id, tenantId: tenantOf(user), role },
      select: { firstName: true, lastName: true, phone: true },
    });
    const account = await this.accounts.update(tenantOf(user), role, id, dto);
    const changes =
      before &&
      describeChanges(before, account, { show: ['firstName', 'lastName'], hide: ['phone'] });
    if (changes && changes.fields.length > 0) {
      await this.trace('users.account_updated', { accountId: id, role, ...changes }, user, req);
    }
    return account;
  }

  private trace(
    action: string,
    metadata: Prisma.InputJsonObject,
    user: AuthenticatedUser,
    req: Request,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    return this.audit.record({ action, resource: 'user', metadata }, user, getRequestMeta(req), tx);
  }

  /** The file of a child often names a parent before their account is opened. */
  private async linkChildren(
    user: AuthenticatedUser,
    { id, email }: Pick<SchoolAccount, 'id' | 'email'>,
    req: Request,
  ): Promise<void> {
    const parent = { id, email, tenantId: tenantOf(user) };
    const author = { actor: user, meta: getRequestMeta(req) };
    await this.prisma.$transaction((tx) => this.parentLinks.openForAddress(tx, parent, author));
  }

  private async list(
    user: AuthenticatedUser,
    role: SchoolAccountRole,
    includeInactive: string | undefined,
  ): Promise<ListStaffResponseDto> {
    const items = await this.accounts.list(tenantOf(user), role, {
      includeInactive: includeInactive === 'true',
    });
    return { items, total: items.length };
  }

  private async assertTeacher(teacherId: string, tenantId: string): Promise<void> {
    const teacher = await this.prisma.user.findFirst({
      where: { id: teacherId, tenantId, role: UserRole.TEACHER, deletedAt: null },
      select: { id: true },
    });
    if (!teacher) throw new NotFoundException(TEACHER_NOT_FOUND);
  }
}
