import { Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import { afterEach, expect, it, vi } from 'vitest';

import { CrashReportsService } from './crash-reports.service';

vi.mock('@sentry/nestjs', () => ({ captureEvent: vi.fn() }));

afterEach(() => vi.restoreAllMocks());

it('writes in the log where the app broke, not what the error said', () => {
  const written = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

  new CrashReportsService().record({
    screen: 'students/[id]',
    name: 'RangeError',
    message: 'Invalid time value',
    platform: 'ios',
    version: '1.4.0',
  });

  expect(written.mock.calls).toEqual([['phone app: RangeError on students/[id] (ios 1.4.0)']]);
  expect(Sentry.captureEvent).toHaveBeenCalledTimes(1);
});
