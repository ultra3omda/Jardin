import { Injectable, Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';

import type { CrashReportDto } from './dto/crash-report.dto';

@Injectable()
export class CrashReportsService {
  private readonly logger = new Logger(CrashReportsService.name);

  /** To Sentry when it is set, and to the log, which leaves out the words of the error. */
  record({ screen, name, message, trace, platform, version }: CrashReportDto): void {
    this.logger.error(`phone app: ${name} on ${screen} (${platform} ${version})`);
    Sentry.captureEvent({
      level: 'error',
      exception: { values: [{ type: name, value: message }] },
      tags: {
        app: 'mobile',
        'mobile.screen': screen,
        'mobile.platform': platform,
        'mobile.version': version,
      },
      extra: { trace },
      // Without it, they would all be grouped under the route that received them.
      fingerprint: ['mobile', screen, name, message],
    });
  }
}
