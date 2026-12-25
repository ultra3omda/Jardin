import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { CrashReportsService } from './crash-reports.service';
import { CrashReportDto } from './dto/crash-report.dto';

/** A phone says each crash once: more than that is somebody playing with the route. */
const A_FEW_AN_HOUR = { default: { limit: 10, ttl: 60 * 60 * 1000 } };

/** Every account may write here, and nobody reads: whoever maintains Klasso does, in Sentry. */
@ApiTags('crash-reports')
@ApiBearerAuth()
@Controller('crash-reports')
export class CrashReportsController {
  constructor(private readonly service: CrashReportsService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle(A_FEW_AN_HOUR)
  @ApiOperation({ summary: 'Tell that a screen of the phone app broke' })
  @ApiResponse({ status: 204, description: 'Noted' })
  report(@Body() dto: CrashReportDto): void {
    this.service.record(dto);
  }
}
