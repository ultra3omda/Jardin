import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { DEMO_SCHOOL_SKIP, DemoSchoolsService } from '../demo/demo-schools.service';
import { outsideServiceLimit } from '../http/time-limit';
import { errorKind } from '../logger/error-kind';
import { TenantContextService } from '../tenant/tenant-context.service';

export interface SmsResult {
  success: boolean;
  /** true when no send was attempted (service disabled, no recipient, demo school). */
  skipped?: boolean;
  error?: string;
}

const SUCCESS_KEY = 'SMS_SENT_SUCCESSFULLY';

const TUNISIA = '216';
/** Length of a Tunisian number without the code of the country. */
const LOCAL_DIGITS = 8;

/** The number as the provider dials it, however it was typed: `+21620123456`. */
function toE164(typed: string): string {
  const digits = typed.replace(/\D/g, '');
  const number = digits.replace(/^0+/, '');
  const isInternational =
    typed.trim().startsWith('+') ||
    digits.startsWith('00') ||
    (number.length > LOCAL_DIGITS && number.startsWith(TUNISIA));
  return isInternational ? `+${number}` : `+${TUNISIA}${number}`;
}

/**
 * GTM — Orange Tunisie SMS sender (BulkSmsAPI, unitary `sendSms`).
 * See docs/notifications/orange-sms.md.
 *
 * Hand-rolled REST client (mirrors ExpoPushService): keeps the API CJS-friendly,
 * single-message use only. Design rule (mirrors ResendService / ExpoPushService):
 * this service NEVER throws — SMS is a best-effort side-channel; a failure must
 * not cascade into the business flow. Disabled (skipped) when Orange creds are
 * unset, so the API boots and works without an SMS provider configured.
 *
 * An SMS is always sent for the school of the current request: that is how a
 * demo school, which texts nobody, is recognised.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly bearerToken?: string;
  private readonly basicToken?: string;
  private readonly endpoint: string;
  private readonly enabled: boolean;

  constructor(
    private readonly config: ConfigService,
    private readonly tenantContext: TenantContextService,
    private readonly demoSchools: DemoSchoolsService,
  ) {
    this.bearerToken = this.config.get<string>('sms.bearerToken') || undefined;
    const email = this.config.get<string>('sms.email') || undefined;
    const password = this.config.get<string>('sms.password') || undefined;
    const host = this.config.get<string>('sms.host', 'inside.api.orange.tn');
    const path = this.config.get<string>(
      'sms.sendPath',
      '/BulkSmsAPI/1.0/campaigns/basicApi/sendSms',
    );
    this.endpoint = `https://${host}${path}`;
    this.basicToken =
      email && password ? Buffer.from(`${email}:${password}`).toString('base64') : undefined;
    this.enabled = Boolean(this.bearerToken && this.basicToken);
    if (!this.enabled) {
      this.logger.log(
        'SMS disabled — set ORANGE_SMS_BEARER_TOKEN/EMAIL/PASSWORD to enable Orange SMS.',
      );
    }
  }

  /** Whether Klasso sends text messages at all: without a provider, none leaves. */
  get isConfigured(): boolean {
    return this.enabled;
  }

  /**
   * Send a single SMS via Orange BulkSmsAPI. Non-blocking by contract — always
   * resolves, never rejects.
   * @param to Phone number, with or without the +216 country code.
   * @param body Message text (sms_content).
   */
  async send(to: string | null | undefined, body: string): Promise<SmsResult> {
    if (!this.enabled) return { success: false, skipped: true, error: 'SMS disabled' };
    if (!to) return { success: false, skipped: true, error: 'No recipient' };

    const refusal = await this.findRefusal();
    if (refusal) return refusal;

    const contact = toE164(to);
    // undici cannot emit two distinct Authorization headers; Orange's reference
    // sends Bearer (gateway) + Basic (account) — concatenated here.
    const headers: Record<string, string> = {
      Accept: '*/*',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.bearerToken}, Basic ${this.basicToken}`,
    };

    try {
      const res = await fetch(this.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ language: 'FR', sms_content: body, contacts: [contact] }),
        signal: outsideServiceLimit(),
      });
      if (res.status !== 200) {
        this.logger.error(`SMS failed to=${this.mask(contact)} HTTP ${res.status}`);
        return { success: false, error: `Orange SMS HTTP ${res.status}` };
      }
      const payload = (await res.json().catch(() => ({}))) as { key?: string; error?: unknown };
      const ok = (payload.key === undefined || payload.key === SUCCESS_KEY) && !payload.error;
      if (!ok) {
        this.logger.error(`SMS rejected to=${this.mask(contact)} key=${payload.key ?? '?'}`);
        return { success: false, error: String(payload.error ?? payload.key ?? 'Unknown') };
      }
      this.logger.log(`SMS sent to=${this.mask(contact)}`);
      return { success: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(`SMS send failed to=${this.mask(contact)}: ${errMsg}`);
      return { success: false, error: errMsg };
    }
  }

  /** Why the current school may not text anybody, or null when it may. */
  private async findRefusal(): Promise<SmsResult | null> {
    const tenantId = this.tenantContext.getTenantId();
    if (!tenantId) return { success: false, skipped: true, error: 'No school' };
    try {
      return (await this.demoSchools.isDemo(tenantId)) ? DEMO_SCHOOL_SKIP : null;
    } catch (err) {
      const error = errorKind(err);
      this.logger.error(`SMS not sent, the school could not be read: ${error}`);
      return { success: false, error };
    }
  }

  /** Redact a phone number for safe logging (PII — never log in full). */
  private mask(phone: string): string {
    return phone.length > 4 ? `••••${phone.slice(-4)}` : '••••';
  }
}
