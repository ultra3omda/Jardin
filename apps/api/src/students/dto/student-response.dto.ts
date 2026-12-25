import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Sex, StudentStatus } from '@prisma/client';

import { OwedAgainDto } from '../../billing/fees/dto/open-balance.dto';

export class ClassSummaryDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() level!: string;
}

/**
 * A pupil in a list. It never carries medical notes, the address or the previous
 * schooling, whoever asks: those are read one file at a time.
 */
export class StudentListItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty({ format: 'date' }) dateOfBirth!: string;
  @ApiProperty({ enum: Sex }) sex!: Sex;

  @ApiProperty({ description: 'Copy of the class name, empty without a class. Display only.' })
  classroom!: string;

  @ApiProperty({ type: String, nullable: true, description: 'What puts a pupil in a class' })
  classId!: string | null;

  @ApiPropertyOptional({ type: ClassSummaryDto, nullable: true })
  class!: ClassSummaryDto | null;

  @ApiProperty({ format: 'date' }) enrollmentDate!: string;
  @ApiProperty({ type: String, nullable: true }) photoUrl!: string | null;

  @ApiProperty({ enum: StudentStatus, description: 'ALUMNI: graduated or left the school' })
  status!: StudentStatus;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Set once the pupil is archived; read by the direction only',
  })
  archivedAt!: string | null;

  @ApiPropertyOptional({
    description: 'Contact address, for the direction and the staff. It gives no access.',
  })
  parentEmail?: string;
}

/** The file of a pupil. The optional keys are left out for whoever may not read them. */
export class StudentResponseDto extends StudentListItemDto {
  @ApiProperty({ type: String, nullable: true }) nationality!: string | null;
  @ApiProperty() siblingsCount!: number;
  @ApiProperty({ type: String, nullable: true }) motherTongue!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Not for teachers' })
  previousSchooling?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Not for teachers' })
  addressLine?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Not for teachers' })
  city?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Not for teachers' })
  postalCode?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Not for teachers' })
  country?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'For a teacher, only when the pupil is in a class they are assigned to',
  })
  medicalNotes?: string | null;

  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

/** The file of a pupil who is back in the lists. */
export class RestoredStudentDto extends StudentResponseDto {
  @ApiProperty({
    type: OwedAgainDto,
    nullable: true,
    description: 'The instalments that the archiving had cancelled; null when none came back',
  })
  owedAgain!: OwedAgainDto | null;
}

export class ListStudentsResponseDto {
  @ApiProperty({ type: [StudentListItemDto] }) items!: StudentListItemDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
}

/** Lot démo parent — un enfant rattaché au parent connecté (avec sa classe). */
export class MyChildDto {
  @ApiProperty() id!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiPropertyOptional() classId!: string | null;
  @ApiPropertyOptional() className!: string | null;
  @ApiPropertyOptional() classLevel!: string | null;
  @ApiPropertyOptional() photoUrl!: string | null;
}
