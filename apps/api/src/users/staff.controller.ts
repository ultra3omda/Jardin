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
import { createId } from '@paralleldrive/cuid2';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { PrismaService } from '../common/prisma/prisma.service';
import { ParentLinksService } from '../parent-relations/parent-links.service';
import type { SchoolAccountRole } from './accounts/school-account.roles';
import { type SchoolAccount, SchoolAccountsService } from './accounts/school-accounts.service';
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
  ): Promise<StaffUserResponseDto> {
    return this.accounts.create(tenantOf(user), { ...dto, role: UserRole.TEACHER });
  }

  @Patch('teachers/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update a teacher (V9)' })
  async updateTeacher(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateTeacherDto,
  ): Promise<StaffUserResponseDto> {
    return this.accounts.update(tenantOf(user), UserRole.TEACHER, id, dto);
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
  ): Promise<StaffUserResponseDto> {
    return this.accounts.create(tenantOf(user), { ...dto, role: UserRole.STAFF });
  }

  @Patch('staff/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update a staff member (T2c)' })
  async updateStaff(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateStaffDto,
  ): Promise<StaffUserResponseDto> {
    return this.accounts.update(tenantOf(user), UserRole.STAFF, id, dto);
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
    const account = await this.accounts.create(tenantOf(user), { ...dto, role: UserRole.PARENT });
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
    const account = await this.accounts.update(tenantOf(user), UserRole.PARENT, id, dto);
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
    if (!user.tenantId) throw new ForbiddenException('TENANT_REQUIRED');
    await this.assertTeacher(teacherId, user.tenantId);
    const rows = await this.prisma.teacherSubject.findMany({
      where: { tenantId: user.tenantId, teacherUserId: teacherId },
      include: { subject: { select: { id: true, name: true, emoji: true } } },
      orderBy: { subject: { name: 'asc' } },
    });
    return {
      items: rows.map((r) => ({
        subjectId: r.subjectId,
        name: r.subject.name,
        emoji: r.subject.emoji,
      })),
    };
  }

  @Patch('teachers/:id/subjects')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: "Replace the full set of a teacher's subjects" })
  async setTeacherSubjects(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') teacherId: string,
    @Body() dto: SetTeacherSubjectsDto,
  ): Promise<{ items: TeacherSubjectDto[] }> {
    if (!user.tenantId) throw new ForbiddenException('TENANT_REQUIRED');
    const tenantId = user.tenantId;
    await this.assertTeacher(teacherId, tenantId);

    const uniqueIds = [...new Set(dto.subjectIds)];
    if (uniqueIds.length > 0) {
      const found = await this.prisma.subject.count({
        where: { tenantId, id: { in: uniqueIds }, deletedAt: null },
      });
      if (found !== uniqueIds.length) {
        throw new NotFoundException({ code: 'SUBJECT_NOT_FOUND' });
      }
    }

    // Full replace: clear then recreate. Cheap (a teacher has a handful of subjects).
    await this.prisma.$transaction([
      this.prisma.teacherSubject.deleteMany({ where: { tenantId, teacherUserId: teacherId } }),
      ...(uniqueIds.length > 0
        ? [
            this.prisma.teacherSubject.createMany({
              data: uniqueIds.map((subjectId) => ({
                id: createId(),
                tenantId,
                teacherUserId: teacherId,
                subjectId,
              })),
            }),
          ]
        : []),
    ]);

    return this.listTeacherSubjects(user, teacherId);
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
    if (!teacher) throw new NotFoundException({ code: 'TEACHER_NOT_FOUND' });
  }
}
