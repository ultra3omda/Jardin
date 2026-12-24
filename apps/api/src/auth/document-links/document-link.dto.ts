import { ApiProperty } from '@nestjs/swagger';
import { Matches, MaxLength } from 'class-validator';

const LONGEST_PATH = 200;
/** Plain segments only: neither another site, nor a way up, nor a search. */
const PDF_OF_THE_API = /^\/api\/(?:[\w-]+\/)+pdf$/;

export class DocumentLinkRequestDto {
  @ApiProperty({ example: '/api/bulletins/cm1pupil/cm1term/pdf' })
  @MaxLength(LONGEST_PATH)
  @Matches(PDF_OF_THE_API)
  path!: string;
}

export class DocumentLinkDto {
  @ApiProperty({
    description: 'From the root of the API, link included',
    example: '/api/bulletins/cm1pupil/cm1term/pdf?link=eyJ…',
  })
  url!: string;
}
