import { ApiProperty } from '@nestjs/swagger';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';

export class UpdateCommercialAgentDto {
  @ApiProperty({ description: 'false signs the agent out and keeps them out, true lets them in.' })
  @IsJsonBoolean()
  isActive!: boolean;
}
