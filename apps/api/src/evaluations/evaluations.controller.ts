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
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import {
  AdminClassPerfDto,
  ChildGradesDto,
  ClassEvalStatsDto,
  CreateEvaluationDto,
  EvaluationResponseDto,
  EvaluationWithGradesResponseDto,
  GradeResponseDto,
  ListEvaluationsResponseDto,
  MyGradesQueryDto,
  UpdateEvaluationDto,
  UpsertGradeDto,
} from './dto/evaluation.dto';
import { EvaluationsService } from './evaluations.service';
import { GradeStatisticsService } from './grade-statistics.service';
import { GradesService } from './grades.service';

/** V6 — Evaluations + Grades (TEACHER & SCHOOL_ADMIN). */
@ApiTags('evaluations')
@ApiBearerAuth()
@Controller('evaluations')
export class EvaluationsController {
  constructor(
    private readonly service: EvaluationsService,
    private readonly grades: GradesService,
    private readonly statistics: GradeStatisticsService,
  ) {}

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  @ApiOperation({ summary: 'List evaluations (filters: classId, gradePeriodId, subjectId)' })
  @ApiResponse({ status: 200, type: ListEvaluationsResponseDto })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('classId') classId?: string,
    @Query('gradePeriodId') gradePeriodId?: string,
    @Query('subjectId') subjectId?: string,
  ): Promise<ListEvaluationsResponseDto> {
    return this.service.listEvaluations(user, { classId, gradePeriodId, subjectId });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create an evaluation (SCHOOL_ADMIN, TEACHER on assigned class)' })
  @ApiResponse({ status: 201, type: EvaluationResponseDto })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateEvaluationDto,
  ): Promise<EvaluationResponseDto> {
    return this.service.createEvaluation(dto, user);
  }

  // ─── Mobile aggregation routes (must be declared before /:id) ───────────

  @Get('my-grades')
  @Roles(UserRole.PARENT)
  @ApiOperation({ summary: 'PARENT — averages of each child in a term (the current one by default)' })
  @ApiResponse({ status: 200, type: [ChildGradesDto] })
  myGrades(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: MyGradesQueryDto,
  ): Promise<ChildGradesDto[]> {
    return this.statistics.forParent(user, query.gradePeriodId);
  }

  @Get('my-classes')
  @Roles(UserRole.TEACHER)
  @ApiOperation({ summary: 'TEACHER — evaluation progress per assigned class/subject' })
  @ApiResponse({ status: 200, type: [ClassEvalStatsDto] })
  myClasses(@CurrentUser() user: AuthenticatedUser): Promise<ClassEvalStatsDto[]> {
    return this.statistics.forTeacher(user);
  }

  @Get('admin-perf')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'SCHOOL_ADMIN — class performance overview for current period' })
  @ApiResponse({ status: 200, type: [AdminClassPerfDto] })
  adminPerf(@CurrentUser() user: AuthenticatedUser): Promise<AdminClassPerfDto[]> {
    return this.statistics.forDirection(user);
  }

  // ─── Standard CRUD routes ─────────────────────────────────────────────────

  @Get(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  @ApiOperation({ summary: 'Get evaluation with all grades' })
  @ApiResponse({ status: 200, type: EvaluationWithGradesResponseDto })
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<EvaluationWithGradesResponseDto> {
    return this.service.getEvaluationWithGrades(id, user);
  }

  @Patch(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update an evaluation (SCHOOL_ADMIN, TEACHER on assigned class)' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateEvaluationDto,
    @Req() req: Request,
  ): Promise<EvaluationResponseDto> {
    return this.service.updateEvaluation(id, dto, user, getRequestMeta(req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Delete an evaluation (SCHOOL_ADMIN, TEACHER on assigned class)' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.service.deleteEvaluation(id, user, getRequestMeta(req));
  }

  @Put(':id/grades')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Upsert a grade for one student on this evaluation' })
  @ApiResponse({ status: 200, type: GradeResponseDto })
  upsertGrade(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') evaluationId: string,
    @Body() dto: UpsertGradeDto,
    @Req() req: Request,
  ): Promise<GradeResponseDto> {
    return this.grades.save(evaluationId, dto, user, getRequestMeta(req));
  }

  @Delete(':id/grades/:studentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Delete a grade' })
  deleteGrade(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') evaluationId: string,
    @Param('studentId') studentId: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.grades.remove(evaluationId, studentId, user, getRequestMeta(req));
  }
}
