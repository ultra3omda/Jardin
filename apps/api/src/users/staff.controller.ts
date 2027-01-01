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
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { TEACHER_NOT_FOUND } from '../classes/teacher-check';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type { SchoolAccountRole } from './accounts/school-account.roles';
import { type AccountAuthor, SchoolAccountsService } from './accounts/school-accounts.service';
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

const authorOf = (actor: AuthenticatedUser, req: Request): AccountAuthor => ({
  actor,
  meta: getRequestMeta(req),
});

@ApiTags('staff')
@ApiBearerAuth('access-token')
@Controller('users')
export class StaffController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: SchoolAccountsService,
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
    return this.accounts.create(
      tenantOf(user),
      { ...dto, role: UserRole.TEACHER },
      authorOf(user, req),
    );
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
    return this.accounts.update(tenantOf(user), UserRole.TEACHER, id, dto, authorOf(user, req));
  }

  @Delete('teachers/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Soft-delete a teacher (V9)' })
  async deleteTeacher(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.accounts.deactivate(tenantOf(user), UserRole.TEACHER, id, authorOf(user, req));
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
  @ApiOperation({ summary: 'Create a staff account, or write down somebody without access (T2c)' })
  @ApiConflictResponse({ description: ADDRESS_CONFLICT })
  async createStaff(
    @CurrentUser() user: AuthenticatedUser,
    @Body() { hasAccess = true, email, ...who }: CreateStaffDto,
    @Req() req: Request,
  ): Promise<StaffUserResponseDto> {
    return this.accounts.create(
      tenantOf(user),
      { ...who, email: hasAccess ? email : undefined, role: UserRole.STAFF },
      authorOf(user, req),
    );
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
    return this.accounts.update(tenantOf(user), UserRole.STAFF, id, dto, authorOf(user, req));
  }

  @Delete('staff/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Soft-delete a staff member (T2c)' })
  async deleteStaff(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.accounts.deactivate(tenantOf(user), UserRole.STAFF, id, authorOf(user, req));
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
    return this.accounts.create(
      tenantOf(user),
      { ...dto, role: UserRole.PARENT },
      authorOf(user, req),
    );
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
    return this.accounts.update(tenantOf(user), UserRole.PARENT, id, dto, authorOf(user, req));
  }

  @Delete('parents/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Close a parent account' })
  async deleteParent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.accounts.deactivate(tenantOf(user), UserRole.PARENT, id, authorOf(user, req));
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
        const metadata = { accountId: teacherId, ...changes };
        const event = { action: 'users.subjects_changed', resource: 'user', metadata };
        await this.audit.record(event, user, getRequestMeta(req), tx);
      }
      return { items: await subjectsOf(tx, teacher) };
    });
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
