import { BadRequestException, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { render } from '@react-email/render';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { neverAnswers } from '../../test/support/never-answers';
import type { SendEmailOptions, SendResult } from '../common/email/resend.service';
import { ResendService } from '../common/email/resend.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { DemoRequestsService } from './demo-requests.service';
import type { CreateDemoRequestDto } from './dto/demo-request.dto';

vi.mock('../common/http/time-limit', () => ({
  outsideServiceLimit: () => AbortSignal.timeout(5),
}));

const TEAM = 'team@klasso.example';
const PROSPECT = 'direction@ecole-exemple.tn';
const VISITOR = { ip: '203.0.113.7', userAgent: 'vitest' };

interface AuditRow {
  id: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

interface RecentRequestFilter {
  action: string;
  createdAt: { gte: Date };
  metadata: { path: string[]; equals: string };
}

/** The audit queries `submit` and `listForAdmin` rely on, over an array. */
class FakeAuditLog {
  rows: AuditRow[] = [];

  create = vi.fn(async ({ data }: { data: Omit<AuditRow, 'createdAt'> }) => {
    this.rows = [{ ...data, createdAt: new Date() }, ...this.rows];
    return data;
  });

  delete = vi.fn(async ({ where }: { where: { id: string } }) => {
    this.rows = this.rows.filter((row) => row.id !== where.id);
  });

  findMany = vi.fn(async ({ where }: { where: { action: string } }) =>
    this.rows.filter((row) => row.action === where.action),
  );

  findFirst = vi.fn(async ({ where }: { where: RecentRequestFilter }) => {
    const [key = ''] = where.metadata.path;
    return (
      this.rows.find(
        (row) =>
          row.action === where.action &&
          row.createdAt >= where.createdAt.gte &&
          row.metadata[key] === where.metadata.equals,
      ) ?? null
    );
  });
}

function request(overrides: Partial<CreateDemoRequestDto> = {}): CreateDemoRequestDto {
  return {
    firstName: 'Karim',
    lastName: 'Ben Salem',
    email: PROSPECT,
    phone: '+216 71 123 456',
    schoolName: 'École Exemple',
    studentsCount: '50-200',
    message: 'Appelez-moi après 16 h',
    locale: 'fr',
    elapsedMs: 42_000,
    ...overrides,
  };
}

describe('DemoRequestsService.submit', () => {
  let service: DemoRequestsService;
  let auditLog: FakeAuditLog;
  let settings: Record<string, string | undefined>;
  let send: ReturnType<typeof vi.fn<(options: SendEmailOptions) => Promise<SendResult>>>;
  let siteverify: ReturnType<typeof vi.fn>;

  const mailTo = (address: string): SendEmailOptions | undefined =>
    send.mock.calls.map(([options]) => options).find((options) => options.to === address);

  beforeEach(async () => {
    auditLog = new FakeAuditLog();
    settings = { 'demoRequest.toEmail': TEAM };
    send = vi.fn(async (_options: SendEmailOptions) => ({ success: true, id: 'mail-1' }));
    siteverify = vi.fn(async () => Response.json({ success: true }));
    vi.stubGlobal('fetch', siteverify);

    const tx = { auditLog, $executeRaw: vi.fn() };
    const $transaction = (work: (db: typeof tx) => Promise<unknown>) => work(tx);

    const mod = await Test.createTestingModule({
      providers: [
        DemoRequestsService,
        { provide: PrismaService, useValue: { auditLog, $transaction } },
        { provide: ResendService, useValue: { send } },
        { provide: ConfigService, useValue: { get: (key: string) => settings[key] } },
      ],
    }).compile();
    service = mod.get(DemoRequestsService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('keeping the request', () => {
    it('shows the platform admin everything the prospect typed', async () => {
      const { requestId } = await service.submit(request({ locale: 'ar' }), VISITOR);

      await expect(service.listForAdmin()).resolves.toEqual([
        expect.objectContaining({
          requestId,
          firstName: 'Karim',
          lastName: 'Ben Salem',
          email: PROSPECT,
          phone: '+216 71 123 456',
          schoolName: 'École Exemple',
          studentsCount: '50-200',
          message: 'Appelez-moi après 16 h',
          locale: 'ar',
          status: 'NEW',
        }),
      ]);
    });

    it('keeps everything when no e-mail can be sent', async () => {
      send.mockResolvedValue({ success: false, error: 'domain not verified' });

      await expect(service.submit(request(), VISITOR)).resolves.toMatchObject({ success: true });

      const [saved] = await service.listForAdmin();
      expect(saved).toMatchObject({
        phone: '+216 71 123 456',
        message: 'Appelez-moi après 16 h',
      });
    });

    it('does not report success, nor send anything, when the request cannot be saved', async () => {
      auditLog.create.mockRejectedValueOnce(new Error('database down'));

      await expect(service.submit(request(), VISITOR)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(send).not.toHaveBeenCalled();
    });
  });

  describe('telling the team', () => {
    it('sends the team, in French, what it needs to call back', async () => {
      await service.submit(request({ locale: 'ar' }), VISITOR);

      const mail = mailTo(TEAM);
      expect(mail?.subject).toBe('[Klasso] Nouvelle demande de démo — École Exemple');
      const text = await render(mail!.template, { plainText: true });
      for (const detail of [
        'Karim Ben Salem',
        PROSPECT,
        '+216 71 123 456',
        '50-200',
        'Appelez-moi après 16 h',
        'arabe',
      ]) {
        expect(text).toContain(detail);
      }
    });

    it('writes to the support address when no recipient is configured', async () => {
      settings['demoRequest.toEmail'] = '';

      await service.submit(request(), VISITOR);

      expect(mailTo('support@klasso.tn')).toBeDefined();
    });
  });

  describe('confirming to the prospect', () => {
    it.each([
      ['fr', 'Nous avons bien reçu votre demande de démo'],
      ['en', 'We have received your demo request'],
      ['es', 'Hemos recibido tu solicitud de demo'],
      ['ar', 'لقد تلقّينا طلبكم لعرض توضيحي'],
    ] as const)('writes to the prospect in their language (%s)', async (locale, subject) => {
      const result = await service.submit(request({ locale }), VISITOR);

      expect(mailTo(PROSPECT)?.subject).toContain(subject);
      expect(result.confirmationSent).toBe(true);
    });

    it('lays the Arabic confirmation out from right to left', async () => {
      await service.submit(request({ locale: 'ar' }), VISITOR);

      const html = await render(mailTo(PROSPECT)!.template);
      expect(html).toMatch(/<html[^>]*dir="rtl"[^>]*lang="ar"|<html[^>]*lang="ar"[^>]*dir="rtl"/);
    });

    it('never repeats what was typed: the address may belong to someone else', async () => {
      await service.submit(request({ message: 'BUY-NOW http://spam.example' }), VISITOR);

      const mail = mailTo(PROSPECT)!;
      const text = `${mail.subject} ${await render(mail.template, { plainText: true })}`;
      expect(text).not.toContain('BUY-NOW');
      expect(text).not.toContain('Karim');
      expect(text).not.toContain('École Exemple');
    });

    it('says so when the confirmation could not be sent', async () => {
      send.mockResolvedValue({ success: false, error: 'refused' });

      await expect(service.submit(request(), VISITOR)).resolves.toMatchObject({
        confirmationSent: false,
      });
    });

    it('thanks for a request it kept even when the confirmation cannot be noted', async () => {
      const { create } = auditLog;
      const keep = create.getMockImplementation()!;
      create.mockImplementation(async (row) => {
        if (row.data.action === 'demo.confirmed') throw new Error('connection lost');
        return keep(row);
      });

      await expect(service.submit(request(), VISITOR)).resolves.toMatchObject({
        success: true,
        confirmationSent: false,
      });
    });

    it('confirms once a day to the same address, and keeps the second request', async () => {
      await service.submit(request(), VISITOR);
      send.mockClear();

      const second = await service.submit(request({ message: 'Je précise : deux sites' }), VISITOR);

      expect(second.confirmationSent).toBe(true);
      expect(mailTo(PROSPECT)).toBeUndefined();
      expect(mailTo(TEAM)).toBeDefined();
      await expect(service.listForAdmin()).resolves.toHaveLength(2);
    });

    it('confirms again when the address comes back another day', async () => {
      await service.submit(request(), VISITOR);
      auditLog.rows = auditLog.rows.map((row) => ({
        ...row,
        createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
      }));
      send.mockClear();

      await expect(service.submit(request(), VISITOR)).resolves.toMatchObject({
        confirmationSent: true,
      });
      expect(mailTo(PROSPECT)).toBeDefined();
    });
  });

  describe('keeping robots out', () => {
    it('refuses a request whose hidden field was filled in', async () => {
      await expect(
        service.submit(request({ website: 'http://spam.example' }), VISITOR),
      ).rejects.toMatchObject({ response: { code: 'SPAM_SUSPECTED' } });
      expect(auditLog.rows).toEqual([]);
      expect(send).not.toHaveBeenCalled();
    });

    it.each([
      ['sent as soon as the page is open', 400],
      ['that does not say how long it took', undefined],
    ])('refuses a request %s', async (_case, elapsedMs) => {
      await expect(service.submit(request({ elapsedMs }), VISITOR)).rejects.toMatchObject({
        response: { code: 'SPAM_SUSPECTED' },
      });
      expect(auditLog.rows).toEqual([]);
    });

    it('needs no token while Turnstile is not configured', async () => {
      await expect(service.submit(request(), VISITOR)).resolves.toMatchObject({ success: true });
      expect(siteverify).not.toHaveBeenCalled();
    });

    it('requires a token as soon as Turnstile is configured', async () => {
      settings['turnstile.secretKey'] = 'TEST_SECRET';

      const attempt = service.submit(request(), VISITOR);

      await expect(attempt).rejects.toBeInstanceOf(BadRequestException);
      await expect(attempt).rejects.toMatchObject({ response: { code: 'TURNSTILE_FAILED' } });
      expect(siteverify).not.toHaveBeenCalled();
      expect(auditLog.rows).toEqual([]);
    });

    it('refuses a token Cloudflare rejects', async () => {
      settings['turnstile.secretKey'] = 'TEST_SECRET';
      siteverify.mockResolvedValueOnce(
        Response.json({ success: false, 'error-codes': ['invalid-input-response'] }),
      );

      await expect(
        service.submit(request({ turnstileToken: 'forged' }), VISITOR),
      ).rejects.toMatchObject({ response: { code: 'TURNSTILE_FAILED' } });
      expect(auditLog.rows).toEqual([]);
    });

    it.each([
      ['does not answer', neverAnswers],
      ['cannot be reached', () => Promise.reject(new TypeError('fetch failed'))],
      ['answers with a page', () => Promise.resolve(new Response('<html>'))],
    ])('says that the check failed when Cloudflare %s', async (_case, answer) => {
      settings['turnstile.secretKey'] = 'TEST_SECRET';
      siteverify.mockImplementationOnce(answer);

      await expect(
        service.submit(request({ turnstileToken: 'cf-test' }), VISITOR),
      ).rejects.toMatchObject({ response: { code: 'TURNSTILE_FAILED' } });
      expect(auditLog.rows).toEqual([]);
    });

    it('checks the token with Cloudflare along with the visitor address', async () => {
      settings['turnstile.secretKey'] = 'TEST_SECRET';

      await service.submit(request({ turnstileToken: 'cf-test' }), VISITOR);

      const [url, init] = siteverify.mock.calls[0] as [string, { body: URLSearchParams }];
      expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
      expect(Object.fromEntries(init.body)).toEqual({
        secret: 'TEST_SECRET',
        response: 'cf-test',
        remoteip: VISITOR.ip,
      });
    });
  });

  it('never writes personal data to the logs, even when everything fails', async () => {
    const lines: string[] = [];
    for (const level of ['log', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(Logger.prototype, level).mockImplementation((...args: unknown[]) => {
        lines.push(args.map(String).join(' '));
      });
    }
    send.mockResolvedValue({ success: false, error: `cannot deliver to ${PROSPECT}` });
    await service.submit(request(), VISITOR);
    auditLog.create.mockRejectedValueOnce(new Error(`bad row ${PROSPECT} +216 71 123 456`));
    await service.submit(request(), VISITOR).catch(() => undefined);

    expect(lines.length).toBeGreaterThan(0);
    const written = lines.join('\n');
    for (const personal of [PROSPECT, 'Karim', 'Ben Salem', '71 123 456', 'après 16 h']) {
      expect(written).not.toContain(personal);
    }
  });
});
