import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';

import { Public } from '../auth/decorators/public.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { CreateDemoRequestDto } from './dto/demo-request.dto';
import { DemoRequestsService, type DemoRequestReceipt } from './demo-requests.service';

@ApiTags('public')
@Controller('public/demo-request')
@Public()
export class DemoRequestsController {
  constructor(private readonly service: DemoRequestsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60 * 60 * 1000 } })
  @ApiOperation({ summary: 'Submit a demo request (public landing form)' })
  @ApiResponse({ status: 200, description: '{ success, requestId, confirmationSent }' })
  @ApiResponse({ status: 400, description: 'Invalid field, SPAM_SUSPECTED or TURNSTILE_FAILED' })
  @ApiResponse({ status: 503, description: 'DEMO_REQUEST_NOT_SAVED' })
  async submit(
    @Body() dto: CreateDemoRequestDto,
    @Req() req: Request,
  ): Promise<DemoRequestReceipt> {
    return this.service.submit(dto, getRequestMeta(req));
  }
}
