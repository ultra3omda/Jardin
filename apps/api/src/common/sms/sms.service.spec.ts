import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DemoSchoolsService } from '../demo/demo-schools.service';
import type { TenantContextService } from '../tenant/tenant-context.service';
import { SmsService } from './sms.service';

vi.mock('../http/time-limit', () => ({ outsideServiceLimit: () => AbortSignal.timeout(5) }));

/** A service that never answers: only the time limit ends the wait. */
function neverAnswers(_url: string, { signal }: RequestInit = {}): Promise<Response> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(signal.reason as Error));
  });
}

function configWith(values: Record<string, string | undefined>): ConfigService {
  return {
    get: (k: string, d?: unknown) => values[k] ?? d,
  } as unknown as ConfigService;
}

/** The service as it works inside a request made for `tenantId`. */
function build(
  values: Record<string, string | undefined>,
  { tenantId = 'school-1' as string | null, isDemo = false } = {},
): SmsService {
  return new SmsService(
    configWith(values),
    { getTenantId: () => tenantId } as unknown as TenantContextService,
    { isDemo: async () => isDemo } as unknown as DemoSchoolsService,
  );
}

const ENABLED = {
  'sms.bearerToken': 'bearer_test',
  'sms.email': 'sms@klasso.test',
  'sms.password': 'secret',
  'sms.host': 'inside.api.orange.tn',
  'sms.sendPath': '/BulkSmsAPI/1.0/campaigns/basicApi/sendSms',
};

describe('SmsService (Orange)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is disabled (skipped) when Orange creds are unset', async () => {
    const svc = build({});
    const res = await svc.send('20123456', 'hello');
    expect(res).toEqual({ success: false, skipped: true, error: 'SMS disabled' });
  });

  it.each([
    ['a demo school', { isDemo: true }, 'DEMO_SCHOOL'],
    ['nobody in particular', { tenantId: null }, 'No school'],
  ])('sends nothing on behalf of %s', async (_case, context, error) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await build(ENABLED, context).send('20123456', 'x');

    expect(res).toEqual({ success: false, skipped: true, error });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends nothing, and does not throw, when it cannot tell whether the school is a demo', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const svc = new SmsService(
      configWith(ENABLED),
      { getTenantId: () => 'school-1' } as unknown as TenantContextService,
      {
        isDemo: () => Promise.reject(new Error('connection lost')),
      } as unknown as DemoSchoolsService,
    );

    expect(await svc.send('20123456', 'x')).toMatchObject({ success: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('skips when there is no recipient', async () => {
    const svc = build(ENABLED);
    expect((await svc.send(null, 'x')).skipped).toBe(true);
  });

  it('posts to Orange BulkSmsAPI with +216 prefix, FR language and dual auth', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      json: async () => ({ key: 'SMS_SENT_SUCCESSFULLY', error: null }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const svc = build(ENABLED);
    const res = await svc.send('20123456', 'Code OTP 123456');
    expect(res.success).toBe(true);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe(
      'https://inside.api.orange.tn/BulkSmsAPI/1.0/campaigns/basicApi/sendSms',
    );
    const headers = (init as RequestInit).headers as Record<string, string>;
    expect(headers.Authorization).toMatch(/^Bearer bearer_test, Basic /);
    const body = JSON.parse(String((init as RequestInit).body));
    expect(body).toMatchObject({ language: 'FR', sms_content: 'Code OTP 123456' });
    expect(body.contacts).toEqual(['+21620123456']);
  });

  it('treats key !== SMS_SENT_SUCCESSFULLY as failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ status: 200, json: async () => ({ key: 'ERR', error: 'nope' }) }),
    );
    const svc = build(ENABLED);
    expect((await svc.send('20123456', 'x')).success).toBe(false);
  });

  it('treats non-200 as failure and never throws on network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 401, json: async () => ({}) }));
    expect((await build(ENABLED).send('20123456', 'x')).success).toBe(false);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('boom')));
    const res = await build(ENABLED).send('20123456', 'x');
    expect(res.success).toBe(false);
    expect(res.error).toContain('boom');
  });

  it('gives up on a service that does not answer', async () => {
    vi.stubGlobal('fetch', vi.fn(neverAnswers));

    expect(await build(ENABLED).send('20123456', 'x')).toMatchObject({ success: false });
  });

  it.each([
    ['20123456', '+21620123456'],
    ['+216 20 123 456', '+21620123456'],
    ['21620123456', '+21620123456'],
    ['0021620123456', '+21620123456'],
    ['(+216) 20.123-456', '+21620123456'],
    // Eight digits are a number of the country, whatever they start with.
    ['21612345', '+21621612345'],
    ['+33 6 12 34 56 78', '+33612345678'],
    ['0033 6 12 34 56 78', '+33612345678'],
  ])('sends to « %s » as %s', async (typed, dialled) => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ status: 200, json: async () => ({ key: 'SMS_SENT_SUCCESSFULLY' }) });
    vi.stubGlobal('fetch', fetchMock);

    await build(ENABLED).send(typed, 'x');

    const body = JSON.parse(String(fetchMock.mock.calls[0]![1].body));
    expect(body.contacts).toEqual([dialled]);
  });
});
