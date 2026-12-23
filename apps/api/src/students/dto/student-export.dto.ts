import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsString } from 'class-validator';

export const MAX_EXPORTED_STUDENTS = 1000;

export class ExportStudentsDto {
  @ApiProperty({ type: [String], maxItems: MAX_EXPORTED_STUDENTS })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MAX_EXPORTED_STUDENTS)
  @IsString({ each: true })
  studentIds!: string[];
}

export class ExportedStudentDto {
  @ApiProperty() lastName!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty({ description: 'Name of the class, empty without one' }) classroom!: string;
  @ApiProperty({ description: 'Contact address on the file, empty without one' })
  parentEmail!: string;
  @ApiProperty({ example: '2018-02-03' }) dateOfBirth!: string;
}

export class ExportedStudentsDto {
  @ApiProperty({ type: [ExportedStudentDto], description: 'By last name, then first name' })
  items!: ExportedStudentDto[];
}
