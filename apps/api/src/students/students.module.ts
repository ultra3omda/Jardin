import { Module } from '@nestjs/common';

import { ClassroomModule } from '../attendance/classroom/classroom.module';
import { StudentArchiveService } from './student-archive.service';
import { StudentDirectoryService } from './student-directory.service';
import { StudentsBulkImportService } from './students-bulk-import.service';
import { StudentsExportService } from './students-export.service';
import { StudentsPhotoService } from './students-photo.service';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';

/**
 * V2 — Module Élèves. PrismaService est fourni globalement ; `ClassroomModule`
 * apporte l'envoi et le contrôle des fichiers de l'école.
 */
@Module({
  imports: [ClassroomModule],
  controllers: [StudentsController],
  providers: [
    StudentsService,
    StudentArchiveService,
    StudentDirectoryService,
    StudentsBulkImportService,
    StudentsExportService,
    StudentsPhotoService,
  ],
  exports: [StudentsService],
})
export class StudentsModule {}
