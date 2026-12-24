import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DemoSchoolsService } from '../demo/demo-schools.service';
import { ResendService, type SendEmailOptions } from './resend.service';

vi.mock('../http/time-limit', () => ({ outsideServiceLimit: () => AbortSignal.timeout(5) }));

/** A service that never answers: only the time limit ends the wait. */
function neverAnswers(_url: string, { signal }: RequestInit = {}): Promise<Response> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(signal.reason as Error));
  });
}

const MAIL: SendEmailOptions = {
  tenantId: 'school-1',
  kind: 'notification',
  to: 'leila.trabelsi@example.tn',
  subject: 'Urgence infirmerie — Yassine Trabelsi',
  template: createElement('p', null, 'Bonjour Leila'),
};

/** Everything written to the logs, as one text. */
function spyOnLogs(): () => string {
  const lines: string[] = [];
  for (const level of ['log', 'warn', 'error', 'debug'] as const) {
    vi.spyOn(Logger.prototype, level).mockImplementation((...parts: unknown[]) => {
      lines.push(
        parts.map((part) => (part instanceof Error ? part.stack : String(part))).join(' '),
      );
    });
  }
  return () => lines.join('\n');
}

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('ResendService', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let logs: () => string;
  let isDemo: ReturnType<typeof vi.fn>;
  let service: ResendService;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(reply(200, { id: 'mail-1' }));
    vi.stubGlobal('fetch', fetchMock);
    logs = spyOnLogs();
    isDemo = vi.fn().mockResolvedValue(false);
    service = new ResendService(
      {
        get: (_key: string, fallback: string) => fallback || 're_test',
      } as unknown as ConfigService,
      { isDemo } as unknown as DemoSchoolsService,
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('hands the mail to the provider and returns its reference', async () => {
    expect(await service.send(MAIL)).toEqual({ success: true, id: 'mail-1' });

    const sent = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    expect(sent).toMatchObject({ to: MAIL.to, subject: MAIL.subject });
    expect(sent.text).toContain('Bonjour Leila');
  });

  it('gives up on a provider that does not answer', async () => {
    fetchMock.mockImplementation(neverAnswers);

    expect(await service.send(MAIL)).toMatchObject({ success: false });
  });

  it('sends nothing for a demo school', async () => {
    isDemo.mockResolvedValue(true);

    expect(await service.send(MAIL)).toEqual({
      success: false,
      skipped: true,
      error: 'DEMO_SCHOOL',
    });
    expect(isDemo).toHaveBeenCalledWith('school-1');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['parent-7f3a@import.invalid', 'parent-0000@import.klasso.tn'])(
    'sends nothing to an address nobody can read (%s)',
    async (to) => {
      expect(await service.send({ ...MAIL, to })).toEqual({
        success: false,
        skipped: true,
        error: 'NO_REAL_ADDRESS',
      });

      expect(fetchMock).not.toHaveBeenCalled();
      expect(logs()).toContain('notification');
      expect(logs()).not.toContain(to);
    },
  );

  it('sends nothing when it cannot tell whether the school is a demo', async () => {
    isDemo.mockRejectedValue(new Error('connection lost'));

    expect(await service.send(MAIL)).toMatchObject({ success: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a refusal of the provider without throwing', async () => {
    fetchMock.mockResolvedValue(
      reply(422, {
        name: 'validation_error',
        message: `Invalid \`to\`: ${MAIL.to}`,
        statusCode: 422,
      }),
    );

    expect(await service.send(MAIL)).toEqual({ success: false, error: 'validation_error' });
  });

  it.each([
    ['sent', () => undefined],
    [
      'refused',
      () =>
        fetchMock.mockResolvedValue(
          reply(422, { name: 'validation_error', message: `${MAIL.to} ${MAIL.subject}` }),
        ),
    ],
    ['unreachable', () => fetchMock.mockRejectedValue(new Error(`could not reach ${MAIL.to}`))],
    ['kept for a demo', () => isDemo.mockResolvedValue(true)],
    ['failing', () => isDemo.mockRejectedValue(new Error(`${MAIL.to} ${MAIL.subject}`))],
  ])('never writes who a mail is for or about in the logs (%s)', async (_case, arrange) => {
    arrange();

    await service.send(MAIL);

    expect(logs()).toContain('notification');
    expect(logs()).not.toMatch(/leila|trabelsi|yassine|infirmerie/i);
  });
});
