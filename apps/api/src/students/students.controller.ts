import type { Locale } from '@ecole-saas/shared';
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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { DeleteStudentQueryDto } from '../billing/fees/dto/open-balance.dto';
import { LocalePipe } from '../common/http/locale.pipe';
import { inWordsOf, refusal } from '../imports/refusal';
import { importTexts } from '../imports/texts';
import { BulkImportResponseDto } from './dto/bulk-import.dto';
import { PhotoUploadResponseDto, PhotoUploadUrlDto } from './dto/photo-upload.dto';
import { StudentDirectoryQueryDto, StudentDirectoryResponseDto } from './dto/student-directory.dto';
import { ExportedStudentsDto, ExportStudentsDto } from './dto/student-export.dto';
import { CreateStudentDto, ListStudentsQueryDto, UpdateStudentDto } from './dto/student.dto';
import {
  ListStudentsResponseDto,
  MyChildDto,
  RestoredStudentDto,
  StudentResponseDto,
} from './dto/student-response.dto';
import { StudentArchiveService } from './student-archive.service';
import { StudentDirectoryService } from './student-directory.service';
import { MAX_PUPILS_FILE_BYTES, StudentsBulkImportService } from './students-bulk-import.service';
import { StudentsExportService } from './students-export.service';
import { StudentsPhotoService } from './students-photo.service';
import { StudentsService } from './students.service';

/** Reading a whole file and comparing it with the school keeps the server busy for seconds. */
const FILES = { default: { limit: 20, ttl: 60_000 } };

/**
 * V2 — Module Élèves : Controller REST.
 * RBAC :
 *  - GET    /students            → SCHOOL_ADMIN, TEACHER, PARENT (filtré), STAFF
 *  - GET    /students/directory  → idem (même visibilité)
 *  - GET    /students/:id        → idem
 *  - POST   /students            → SCHOOL_ADMIN
 *  - PATCH  /students/:id        → SCHOOL_ADMIN
 *  - DELETE /students/:id        → SCHOOL_ADMIN (archive)
 *  - POST   /students/:id/restore → SCHOOL_ADMIN
 *  - POST   /students/export     → SCHOOL_ADMIN (tracé)
 */
@ApiTags('students')
@ApiBearerAuth('access-token')
@Controller('students')
export class StudentsController {
  constructor(
    private readonly students: StudentsService,
    private readonly archive: StudentArchiveService,
    private readonly bulkImport: StudentsBulkImportService,
    private readonly exporter: StudentsExportService,
    private readonly photo: StudentsPhotoService,
    private readonly studentDirectory: StudentDirectoryService,
  ) {}

  @Post('bulk-import')
  @Throttle(FILES)
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.SCHOOL_ADMIN)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_PUPILS_FILE_BYTES } }))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary:
      'Bulk import students from CSV or Excel (SCHOOL_ADMIN only). dryRun=true by default — explicit ?dryRun=false to commit.',
    description:
      'Every line gets a verdict. Nothing is written while one is an `error`; a pupil already registered is left as is.',
  })
  @ApiResponse({ status: 200, type: BulkImportResponseDto })
  async bulkImportFile(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Query('dryRun') dryRun: string | undefined,
    @Query('locale', LocalePipe) locale: Locale,
    @Req() req: Request,
  ): Promise<BulkImportResponseDto> {
    if (!file) throw inWordsOf(importTexts(locale), refusal('FILE_REQUIRED'));
    const meta = getRequestMeta(req);
    return this.bulkImport.importFile(file, { user, dryRun: dryRun !== 'false', locale, meta });
  }

  @Post('export')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary:
      'The rows of a CSV export (SCHOOL_ADMIN only). Leaves a trace of who took which pupils',
  })
  @ApiResponse({ status: 200, type: ExportedStudentsDto })
  exportStudents(
    @CurrentUser() user: AuthenticatedUser,
    @Body() { studentIds }: ExportStudentsDto,
    @Req() req: Request,
  ): Promise<ExportedStudentsDto> {
    return this.exporter.export(studentIds, user, getRequestMeta(req));
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Create a student (SCHOOL_ADMIN only)' })
  @ApiResponse({ status: 201, type: StudentResponseDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateStudentDto,
    @Req() req: Request,
  ): Promise<StudentResponseDto> {
    return this.students.create(dto, user, getRequestMeta(req));
  }

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STAFF)
  @ApiOperation({
    summary:
      'List the pupils of today, or those who left, or the archive (PARENT: linked children only)',
  })
  @ApiResponse({ status: 200, type: ListStudentsResponseDto })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListStudentsQueryDto,
  ): Promise<ListStudentsResponseDto> {
    return this.students.list(query, user);
  }

  // Declared before ':id', which would otherwise take "directory" for a pupil id.
  @Get('directory')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STAFF)
  @ApiOperation({
    summary:
      'Every current pupil the caller may see, unpaginated and with names only (pickers, rosters)',
  })
  @ApiResponse({ status: 200, type: StudentDirectoryResponseDto })
  directory(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: StudentDirectoryQueryDto,
  ): Promise<StudentDirectoryResponseDto> {
    return this.studentDirectory.list(query, user);
  }

  @Get('my-children')
  @Roles(UserRole.PARENT, UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: "The connected parent's children (with their class)" })
  @ApiResponse({ status: 200, type: [MyChildDto] })
  myChildren(@CurrentUser() user: AuthenticatedUser): Promise<MyChildDto[]> {
    return this.students.myChildren(user);
  }

  @Get(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STAFF)
  @ApiOperation({
    summary:
      'Get the file of a pupil. PARENT: linked children only. TEACHER: no family details, medical notes for their own classes only.',
  })
  @ApiResponse({ status: 200, type: StudentResponseDto })
  async getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<StudentResponseDto> {
    return this.students.getById(id, user);
  }

  @Patch(':id')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Update a student (SCHOOL_ADMIN only)' })
  @ApiResponse({ status: 200, type: StudentResponseDto })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateStudentDto,
    @Req() req: Request,
  ): Promise<StudentResponseDto> {
    return this.students.update(id, dto, user, getRequestMeta(req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Archive a student (SCHOOL_ADMIN only)' })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, description: 'STUDENT_HAS_OPEN_BALANCE, with `due` and `upcoming`' })
  async softDelete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query() { openBalance }: DeleteStudentQueryDto,
    @Req() req: Request,
  ): Promise<void> {
    await this.archive.archive(id, user, getRequestMeta(req), openBalance);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary:
      'Bring an archived student back, with the instalments that the archiving had cancelled (SCHOOL_ADMIN only)',
  })
  @ApiResponse({ status: 200, type: RestoredStudentDto })
  async restore(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<RestoredStudentDto> {
    return this.archive.restore(id, user, getRequestMeta(req));
  }

  @Post(':id/photo-upload-url')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Get signed R2 PUT URL for student photo (SCHOOL_ADMIN only)' })
  @ApiResponse({ status: 200, type: PhotoUploadResponseDto })
  async getPhotoUploadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: PhotoUploadUrlDto,
  ): Promise<PhotoUploadResponseDto> {
    return this.photo.getPhotoUploadUrl(id, dto.contentType, user);
  }
}
