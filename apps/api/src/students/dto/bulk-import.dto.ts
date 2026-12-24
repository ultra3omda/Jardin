import { ApiProperty } from '@nestjs/swagger';

/** What happens, or would happen, to a line of the file. */
export enum ImportVerdict {
  /** The pupil is added to the school. */
  NEW = 'new',
  /** The pupil is already there, or on another line: nothing changes. */
  KNOWN = 'known',
  /** The line has to be corrected. While there is one, nothing is written at all. */
  ERROR = 'error',
}

/**
 * V2 — Bulk import response DTO.
 * `row` is the number a spreadsheet shows: the header is line 1.
 */
export class CsvRowErrorDto {
  @ApiProperty({ example: 5, description: '1-indexed line number (header = line 1)' })
  row!: number;

  @ApiProperty({
    example: "Classe : « CP-Z » n'existe pas pour l'année 2026-2027.",
    description: 'What to correct, in the language of `locale`',
  })
  message!: string;
}

export class ImportRowDto {
  @ApiProperty({ example: 5, description: '1-indexed line number (header = line 1)' })
  row!: number;

  @ApiProperty({ example: 'Lina Ben Ali', description: 'As typed in the file' })
  name!: string;

  @ApiProperty({ enum: ImportVerdict })
  verdict!: ImportVerdict;

  @ApiProperty({
    type: [String],
    description: 'What to correct, or what to know, in the language of `locale`',
  })
  messages!: string[];
}

export class BulkImportResponseDto {
  @ApiProperty()
  dryRun!: boolean;

  @ApiProperty({ description: 'Pupils added (0 for a dry run, or when a line is wrong)' })
  imported!: number;

  @ApiProperty({ description: 'Lines with a new pupil' })
  valid!: number;

  @ApiProperty({ description: 'Lines whose pupil is already registered' })
  known!: number;

  @ApiProperty({ type: [CsvRowErrorDto] })
  errors!: CsvRowErrorDto[];

  @ApiProperty({ type: [ImportRowDto], description: 'The verdict on every line' })
  rows!: ImportRowDto[];

  @ApiProperty({ type: [String], description: 'Columns of the file that nothing is read from' })
  ignoredColumns!: string[];
}
