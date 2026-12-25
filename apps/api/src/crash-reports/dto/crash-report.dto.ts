import { MAX_CRASH_WORDS } from '@ecole-saas/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const PLATFORMS = ['ios', 'android', 'web'] as const;
const MAX_TRACE = 2000;

/** What a screen of the phone app says when it breaks: where in the code, never about whom. */
export class CrashReportDto {
  @ApiProperty({ example: 'students/[id]', description: 'The route as its file is named' })
  @Matches(/^[\w./()[\]+-]{1,120}$/)
  screen!: string;

  @ApiProperty({ example: 'TypeError' })
  @Matches(/^[\w .$-]{1,60}$/)
  name!: string;

  @ApiProperty({ example: "Cannot read property 'firstName' of null" })
  @IsString()
  @MaxLength(MAX_CRASH_WORDS)
  message!: string;

  @ApiPropertyOptional({ description: 'The components around the one that broke' })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_TRACE)
  trace?: string;

  @ApiProperty({ enum: PLATFORMS })
  @IsIn(PLATFORMS)
  platform!: (typeof PLATFORMS)[number];

  @ApiProperty({ example: '1.4.0', description: 'Version of the application' })
  @Matches(/^[\w.+-]{1,30}$/)
  version!: string;
}
