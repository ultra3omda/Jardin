import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import { createElement } from 'react';

import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { SUPPORT_EMAIL } from '../common/contact';
import { PrismaService } from '../common/prisma/prisma.service';
import { ResendService } from '../common/email/resend.service';
import { outsideServiceLimit } from '../common/http/time-limit';
import { errorKind } from '../common/logger/error-kind';
import { deriveDemoRequests, MAX_DEMO_AUDIT_ROWS, type DemoRequestRecord } from './demo-status.util';
import type { CreateDemoRequestDto } from './dto/demo-request.dto';
import type { UpdateDemoStatusDto } from './dto/demo-admin.dto';
import {
  ProspectConfirmationEmail,
  prospectConfirmationSubject,
} from './emails/prospect-confirmation';
import { TeamNotificationEmail, teamNotificationSubject } from './emails/team-notification';

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Nobody reads the page and fills in the form faster than this; scripts do. */
const MIN_TIME_ON_PAGE_MS = 3_000;

/** One confirmation a day per address: anybody can type somebody else's. */
const CONFIRMATION_INTERVAL_MS = 24 * 60 * 60 * 1_000;
const CONFIRMED_ACTION = 'demo.confirmed';

export interface DemoRequestReceipt {
  success: true;
  requestId: string;
  /**
   * False when no confirmation e-mail left: the page must not promise one. True
   * as well when one left earlier in the day: anybody can type somebody else's
   * address, and must not learn that it already asked for a demo.
   */
  confirmationSent: boolean;
}

interface SiteVerifyResponse {
  success: boolean;
  'error-codes'?: string[];
}

@Injectable()
export class DemoRequestsService {
  private readonly logger = new Logger(DemoRequestsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly resend: ResendService,
    private readonly config: ConfigService,
  ) {}

  async submit(dto: CreateDemoRequestDto, meta: RequestMeta = {}): Promise<DemoRequestReceipt> {
    this.refuseRobots(dto);
    await this.verifyTurnstile(dto.turnstileToken, meta.ip);

    const requestId = `dr_${createId()}`;
    await this.save(requestId, dto, meta);
    this.logger.log(`Demo request ${requestId} saved`);

    const [, confirmationSent] = await Promise.all([
      this.notifyTeam(requestId, dto),
      this.confirmOnceADay(requestId, dto),
    ]);
    return { success: true, requestId, confirmationSent };
  }

  async listForAdmin(): Promise<DemoRequestRecord[]> {
    const [requested, statuses] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { action: 'demo.requested' },
        orderBy: { createdAt: 'desc' },
        take: MAX_DEMO_AUDIT_ROWS,
      }),
      this.prisma.auditLog.findMany({
        where: { action: 'demo.status_changed' },
        orderBy: { createdAt: 'desc' },
        take: MAX_DEMO_AUDIT_ROWS,
      }),
    ]);
    return deriveDemoRequests(requested, statuses);
  }

  async updateStatus(
    superAdminId: string,
    requestId: string,
    dto: UpdateDemoStatusDto,
    meta: RequestMeta,
  ): Promise<DemoRequestRecord> {
    const existing = await this.prisma.auditLog.findFirst({
      where: { action: 'demo.requested', metadata: { path: ['requestId'], equals: requestId } },
    });
    if (!existing) {
      throw new NotFoundException({ code: 'DEMO_REQUEST_NOT_FOUND', message: 'Demande de démo introuvable.' });
    }

    await this.prisma.auditLog.create({
      data: {
        id: createId(),
        action: 'demo.status_changed',
        resource: 'demo',
        tenantId: null,
        userId: superAdminId,
        metadata: { requestId, status: dto.status, ...(dto.note ? { note: dto.note } : {}) },
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });

    const all = await this.listForAdmin();
    const updated = all.find((r) => r.requestId === requestId);
    if (!updated) {
      throw new NotFoundException({ code: 'DEMO_REQUEST_NOT_FOUND', message: 'Demande de démo introuvable.' });
    }
    return updated;
  }

  /**
   * Keeps everything the prospect typed before any e-mail leaves, so that a
   * mail problem never costs a request. When it cannot be kept the answer is an
   * error: the form must not thank somebody nobody will call back.
   */
  private async save(
    requestId: string,
    dto: CreateDemoRequestDto,
    meta: RequestMeta,
  ): Promise<void> {
    const { firstName, lastName, email, phone, schoolName, studentsCount, message, locale } = dto;
    try {
      await this.prisma.auditLog.create({
        data: {
          id: createId(),
          action: 'demo.requested',
          resource: 'public',
          tenantId: null,
          userId: null,
          metadata: {
            requestId,
            firstName,
            lastName,
            email,
            ...(phone ? { phone } : {}),
            schoolName,
            studentsCount,
            ...(message ? { message } : {}),
            locale,
          },
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      });
    } catch (err) {
      // Prisma quotes the row in its messages: only the kind of error is logged.
      const kind = err instanceof Error ? err.name : typeof err;
      this.logger.error(`Demo request ${requestId} could not be saved (${kind})`);
      throw new ServiceUnavailableException({
        code: 'DEMO_REQUEST_NOT_SAVED',
        message: 'Votre demande n’a pas pu être enregistrée. Réessayez dans un instant.',
      });
    }
  }

  private async notifyTeam(requestId: string, dto: CreateDemoRequestDto): Promise<void> {
    const { success } = await this.resend.send({
      tenantId: null,
      kind: 'demo-request',
      to: this.config.get<string>('demoRequest.toEmail') || SUPPORT_EMAIL,
      subject: teamNotificationSubject(dto.schoolName),
      template: createElement(TeamNotificationEmail, { requestId, request: dto }),
    });
    if (!success) {
      this.logger.error(`Demo request ${requestId}: the team could not be notified by e-mail`);
    }
  }

  /**
   * Notes the confirmation before it leaves: requests sent together would all
   * write to an address that may be somebody else's. Never throws, since the
   * request itself was kept.
   *
   * @returns whether a confirmation left today, for this request or an earlier one.
   */
  private async confirmOnceADay(requestId: string, dto: CreateDemoRequestDto): Promise<boolean> {
    try {
      const noteId = await this.noteConfirmation(requestId, dto.email);
      if (!noteId) return true;

      const isSent = await this.confirmToProspect(requestId, dto);
      if (!isSent) await this.prisma.auditLog.delete({ where: { id: noteId } });
      return isSent;
    } catch (error) {
      this.logger.error(`Demo request ${requestId}: not confirmed (${errorKind(error)})`);
      return false;
    }
  }

  /** @returns null when the address was already written to today. */
  private async noteConfirmation(requestId: string, email: string): Promise<string | null> {
    return this.prisma.$transaction(async (tx) => {
      const turn = `demo confirmation: ${email}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${turn}, 0))`;
      const alreadyConfirmed = await tx.auditLog.findFirst({
        where: {
          action: CONFIRMED_ACTION,
          createdAt: { gte: new Date(Date.now() - CONFIRMATION_INTERVAL_MS) },
          metadata: { path: ['email'], equals: email },
        },
        select: { id: true },
      });
      if (alreadyConfirmed) return null;

      const id = createId();
      await tx.auditLog.create({
        data: {
          id,
          action: CONFIRMED_ACTION,
          resource: 'public',
          metadata: { requestId, email },
        },
      });
      return id;
    });
  }

  private async confirmToProspect(requestId: string, dto: CreateDemoRequestDto): Promise<boolean> {
    const { success } = await this.resend.send({
      tenantId: null,
      kind: 'demo-request-confirmation',
      to: dto.email,
      subject: prospectConfirmationSubject(dto.locale),
      template: createElement(ProspectConfirmationEmail, { locale: dto.locale, requestId }),
    });
    if (!success) {
      this.logger.warn(`Demo request ${requestId}: the prospect could not be sent a confirmation`);
    }
    return success;
  }

  /** Two traps people never notice: a hidden field, and the time spent on the page. */
  private refuseRobots({ website, elapsedMs }: CreateDemoRequestDto): void {
    const isTooFast = elapsedMs === undefined || elapsedMs < MIN_TIME_ON_PAGE_MS;
    if (!website && !isTooFast) return;
    this.logger.warn(`Demo request refused: ${website ? 'hidden field filled in' : 'sent too fast'}`);
    throw new BadRequestException({
      code: 'SPAM_SUSPECTED',
      message: 'Cet envoi ressemble à un envoi automatique. Patientez un instant et réessayez.',
    });
  }

  /** With a secret key the token is required; without one the traps and the rate limit stand alone. */
  private async verifyTurnstile(token: string | undefined, ip?: string): Promise<void> {
    const secret = this.config.get<string>('turnstile.secretKey');
    if (!secret) return;
    if (!token) throw turnstileFailed();

    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.append('remoteip', ip);

    const { success, reasons } = await this.askCloudflare(body);
    if (success) return;
    this.logger.warn(`Turnstile rejected: ${reasons.join(',')}`);
    throw turnstileFailed();
  }

  /** One that does not answer cannot vouch for anybody: the visitor is asked to try again. */
  private async askCloudflare(
    body: URLSearchParams,
  ): Promise<{ success: boolean; reasons: string[] }> {
    try {
      const signal = outsideServiceLimit();
      const response = await fetch(TURNSTILE_VERIFY_URL, { method: 'POST', body, signal });
      if (!response.ok) return { success: false, reasons: [`status ${response.status}`] };
      const answer = (await response.json()) as SiteVerifyResponse;
      return { success: answer.success, reasons: answer['error-codes'] ?? [] };
    } catch (error) {
      return { success: false, reasons: [errorKind(error)] };
    }
  }
}

function turnstileFailed(): BadRequestException {
  return new BadRequestException({
    code: 'TURNSTILE_FAILED',
    message: 'Vérification anti-spam échouée.',
  });
}
