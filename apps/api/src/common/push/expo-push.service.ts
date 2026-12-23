import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { DEMO_SCHOOL_SKIP, DemoSchoolsService } from '../demo/demo-schools.service';
import { outsideServiceLimit } from '../http/time-limit';
import { errorKind } from '../logger/error-kind';
import { EXPO_PUSH_TOKEN_RE, PushTokensService } from './push-tokens.service';

export interface ExpoPushMessage {
  /** The school the notification is sent for. */
  tenantId: string;
  /** Expo push token (`ExponentPushToken[...]`) of the phone, when it has one. */
  to: string | null | undefined;
  title: string;
  body: string;
  /** Delivered to the app, e.g. to open the right screen. */
  data?: Record<string, unknown>;
}

export interface ExpoPushResult {
  success: boolean;
  /** true when we deliberately did not attempt a send (no/invalid token, demo school) */
  skipped?: boolean;
  error?: string;
}

/** Expo Push API endpoint (HTTP v2). */
const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

/** Shape of a single push ticket returned by the Expo API. */
interface ExpoPushTicket {
  status?: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

/**
 * V10 — Thin wrapper around the Expo Push HTTP API for mobile notifications.
 *
 * Why a hand-rolled HTTP client instead of `expo-server-sdk`? The SDK ships as
 * an ES Module only (v6+). Our NestJS build targets CommonJS, so a static
 * `import` is downleveled to `require()` and crashes the whole API at boot with
 * `ERR_REQUIRE_ESM`. We only ever send single messages (no batching/receipts),
 * so a ~15-line `fetch` against the documented v2 endpoint is simpler, has zero
 * ESM/CJS friction, and keeps the API bootable. (Node 18+ provides global
 * `fetch`.)
 *
 * Design rule (mirrors {@link ResendService}): this service NEVER throws.
 * A failed push must not cascade into the business flow (sending a message
 * must still succeed even if the recipient's device token is stale). Errors
 * are logged via Pino and surfaced in {@link ExpoPushResult} for the caller
 * to react if needed (typically: ignore and continue).
 *
 * Self-healing: when Expo reports `DeviceNotRegistered` (app uninstalled or
 * token rotated) the stale token is cleared from the `users` table so we stop
 * trying to push to a dead device.
 */
@Injectable()
export class ExpoPushService {
  private readonly logger = new Logger(ExpoPushService.name);
  private readonly accessToken?: string;

  constructor(
    private readonly config: ConfigService,
    private readonly pushTokens: PushTokensService,
    private readonly demoSchools: DemoSchoolsService,
  ) {
    this.accessToken = this.config.get<string>('push.expoAccessToken') || undefined;
  }

  /** Validate an Expo push token's format (no network call). */
  static isExpoPushToken(token: string): boolean {
    return EXPO_PUSH_TOKEN_RE.test(token);
  }

  /**
   * Send a single push notification. Non-blocking by contract — always
   * resolves, never rejects. The logs never hold its title, which often names a
   * child.
   */
  async send({ tenantId, to: token, title, body, data }: ExpoPushMessage): Promise<ExpoPushResult> {
    if (!token) {
      return { success: false, skipped: true, error: 'No push token' };
    }

    if (!ExpoPushService.isExpoPushToken(token)) {
      this.logger.warn(`Invalid Expo push token format, clearing: ${this.mask(token)}`);
      await this.clearToken(token);
      return { success: false, skipped: true, error: 'Invalid token format' };
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (this.accessToken) {
      headers.Authorization = `Bearer ${this.accessToken}`;
    }

    try {
      if (await this.demoSchools.isDemo(tenantId)) {
        this.logger.log('Push not sent, demo school');
        return DEMO_SCHOOL_SKIP;
      }
      const response = await fetch(EXPO_PUSH_ENDPOINT, {
        method: 'POST',
        headers,
        body: JSON.stringify([{ to: token, sound: 'default', title, body, data: data ?? {} }]),
        signal: outsideServiceLimit(),
      });

      if (!response.ok) {
        const errMsg = `Expo push HTTP ${response.status}`;
        this.logger.error(`${errMsg} token=${this.mask(token)}`);
        return { success: false, error: errMsg };
      }

      const payload = (await response.json()) as { data?: ExpoPushTicket[] | ExpoPushTicket };
      const ticket = Array.isArray(payload.data) ? payload.data[0] : payload.data;

      if (ticket && ticket.status === 'error') {
        const errorCode = ticket.details?.error;
        this.logger.warn(
          `Expo push rejected token=${this.mask(token)} error=${errorCode ?? 'unknown'}`,
        );
        if (errorCode === 'DeviceNotRegistered') {
          await this.clearToken(token);
        }
        return { success: false, error: ticket.message ?? errorCode ?? 'Unknown push error' };
      }

      this.logger.log(`Push sent token=${this.mask(token)} id=${ticket?.id ?? 'unknown'}`);
      return { success: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Push send failed token=${this.mask(token)}: ${errMsg}`);
      return { success: false, error: errMsg };
    }
  }

  /**
   * Clear a stale/invalid token from every user that holds it. Tokens are
   * globally unique per physical device, so clearing by token value is safe
   * and tenant-agnostic (a dead device must stop receiving pushes everywhere).
   */
  private async clearToken(token: string): Promise<void> {
    try {
      await this.pushTokens.forget(token);
    } catch (err) {
      this.logger.error(`Failed to clear invalid push token: ${errorKind(err)}`);
    }
  }

  /** Redact a push token for safe logging (never log the full token). */
  private mask(token: string): string {
    return token.length > 18 ? `${token.slice(0, 18)}…` : token;
  }
}
