import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional, Min } from 'class-validator';

import { HEAVIEST_FILE } from './announced-file';

const LIMITS = Object.entries(HEAVIEST_FILE)
  .map(([kind, megabytes]) => `${kind} ${megabytes} MB`)
  .join(', ');

/** What every request for a link says of the file, beside its type. */
export class AnnouncedSizeDto {
  // Asked of everybody, but not here: `acceptedSize` tells what to do to a page that says none.
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    example: 184_320,
    description:
      'Weight in bytes of the file that will be sent: the link takes this weight and no other. ' +
      `At most: ${LIMITS}. 400 \`UPLOAD_SIZE_MISSING\` without it; 413 \`UPLOAD_TOO_LARGE\` over ` +
      'the limit, named in `megabytes`. A demo school takes no file: 403 `DEMO_TAKES_NO_FILE`.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  size?: number;
}
