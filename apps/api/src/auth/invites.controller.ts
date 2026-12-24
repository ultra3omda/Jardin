import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { InviteLookupDto } from '../admin/dto/invite-token-response.dto';
import { InviteTokensService } from '../admin/invite-tokens.service';
import { Public } from './decorators/public.decorator';
import { LookupInviteDto } from './dto/lookup-invite.dto';

@ApiTags('auth')
@Controller('auth/invites')
export class InvitesController {
  constructor(private readonly inviteTokens: InviteTokensService) {}

  @Public()
  @Post('lookup')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'What an invitation opens, for the page its link leads to',
    description:
      'Does not use the invitation. Answers the same 404 for an unknown, used, revoked or expired one.',
  })
  @ApiResponse({ status: 200, type: InviteLookupDto })
  async lookup(@Body() { token }: LookupInviteDto): Promise<InviteLookupDto> {
    return this.inviteTokens.lookup(token);
  }
}
