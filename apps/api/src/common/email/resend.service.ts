import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { render } from '@react-email/render';
import { Resend, type CreateEmailRequestOptions } from 'resend';
import type { ReactElement } from 'react';

import { DEMO_SCHOOL_SKIP, DemoSchoolsService } from '../demo/demo-schools.service';
import { outsideServiceLimit } from '../http/time-limit';
import { errorKind } from '../logger/error-kind';
import { isUndeliverableEmail } from './undeliverable-address';

export interface SendEmailOptions {
  /** The school the mail is sent for; `null` when Klasso itself writes. */
  tenantId: string | null;
  /** What the mail is, for the logs: `password-reset`… Never a name or an address. */
  kind: string;
  to: string;
  subject: string;
  template: ReactElement;
  /** Optional override; defaults to EMAIL_FROM env var */
  from?: string;
}

export interface SendResult {
  success: boolean;
  /** true when no send was attempted: a demo school, or an address nobody reads. */
  skipped?: boolean;
  id?: string;
  /** Code of the failure. The provider's own sentence may quote the address. */
  error?: string;
}

const NO_REAL_ADDRESS_SKIP = { success: false, skipped: true, error: 'NO_REAL_ADDRESS' } as const;

/**
 * Thin wrapper around the Resend SDK. Renders @react-email JSX templates to
 * HTML + plaintext and ships them via the Resend HTTP API.
 *
 * Design rule: this service NEVER throws. Email-send failures must not
 * cascade into the auth flow (e.g. a user must still be able to register
 * even if our Resend account is rate-limited). Errors are logged via Pino
 * and returned in the `SendResult` so the caller can react if needed
 * (typically: ignore and continue).
 *
 * The logs hold the provider's reference, which finds the mail in its console,
 * and never the address or the subject: both name people, often a child.
 */
@Injectable()
export class ResendService {
  private readonly logger = new Logger(ResendService.name);
  private readonly client: Resend;
  private readonly defaultFrom: string;

  constructor(
    private readonly config: ConfigService,
    private readonly demoSchools: DemoSchoolsService,
  ) {
    const apiKey = this.config.get<string>('email.resendApiKey', '');
    this.defaultFrom = this.config.get<string>('email.from', 'onboarding@resend.dev');
    this.client = new Resend(apiKey);
  }

  async send(opts: SendEmailOptions): Promise<SendResult> {
    const from = opts.from ?? this.defaultFrom;
    if (isUndeliverableEmail(opts.to)) {
      this.logger.log(`E-mail not sent, no real address: kind=${opts.kind}`);
      return NO_REAL_ADDRESS_SKIP;
    }
    try {
      if (await this.demoSchools.isDemo(opts.tenantId)) {
        this.logger.log(`E-mail not sent, demo school: kind=${opts.kind}`);
        return DEMO_SCHOOL_SKIP;
      }
      const [html, text] = await Promise.all([
        render(opts.template, { pretty: false }),
        render(opts.template, { plainText: true }),
      ]);
      // The SDK sets no time limit, and hands its options to `fetch` as they are.
      const options: CreateEmailRequestOptions & { signal: AbortSignal } = {
        signal: outsideServiceLimit(),
      };
      const result = await this.client.emails.send(
        { from, to: opts.to, subject: opts.subject, html, text },
        options,
      );
      if (result.error) {
        this.logger.warn(`E-mail refused: kind=${opts.kind} error=${result.error.name}`);
        return { success: false, error: result.error.name };
      }
      this.logger.log(`E-mail sent: kind=${opts.kind} id=${result.data?.id}`);
      return { success: true, id: result.data?.id };
    } catch (err) {
      const error = errorKind(err);
      this.logger.error(`E-mail failed: kind=${opts.kind} error=${error}`);
      return { success: false, error };
    }
  }
}
