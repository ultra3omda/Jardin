import { AsyncResource } from 'node:async_hooks';
import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';

import type { SendResult } from '../../common/email/resend.service';
import { errorKind } from '../../common/logger/error-kind';

/**
 * Four mails a second. The provider accepts ten for the whole platform: the
 * welcome mails take up to five, and the links people are waiting for to sign
 * in do not queue here.
 */
const PACE_MS = 250;

/** How long to wait after each refusal. Past the last one, the mail is given up. */
const RETRY_AFTER_MS = [2_000, 5_000, 15_000, 30_000];

/**
 * Refusals that say the mail did not leave. After a lost connection it may have
 * left: sending it again would tell the same person twice.
 */
const WORTH_ANOTHER_TRY = new Set(['rate_limit_exceeded', 'internal_server_error']);

/** `personal`: about one person, sent before what is `mass`, for a whole school. */
export type MailLane = 'personal' | 'mass';

/** Writes the mail and sends it; null when it does not have to leave any more. */
type Send = () => Promise<SendResult | null>;

interface WaitingMail {
  lane: MailLane;
  send: Send;
  refusals: number;
}

/**
 * Sends the notification mails one after the other, below what the provider
 * accepts, and again when it asks to slow down.
 *
 * They wait in memory: those that have not left when the server stops are lost.
 * What they announce is not, since it is in the list of notifications.
 */
@Injectable()
export class MailPacer implements OnModuleDestroy {
  private readonly logger = new Logger(MailPacer.name);
  private readonly lanes: Record<MailLane, WaitingMail[]> = { personal: [], mass: [] };
  private isSending = false;
  private isStopping = false;

  onModuleDestroy(): void {
    this.isStopping = true;
    const waiting = this.lanes.personal.length + this.lanes.mass.length;
    if (waiting > 0) this.logger.warn(`Stopping with ${waiting} mail(s) not sent`);
  }

  /** Returns at once. `send` runs in the context of its caller: the one of a school. */
  add(lane: MailLane, send: Send): void {
    this.lanes[lane].push({ lane, send: AsyncResource.bind(send), refusals: 0 });
    if (!this.isSending) void this.sendAll();
  }

  private async sendAll(): Promise<void> {
    this.isSending = true;
    for (let mail = this.next(); mail; mail = this.next()) {
      await sleep(await this.sendOne(mail));
    }
    this.isSending = false;
  }

  private next(): WaitingMail | undefined {
    if (this.isStopping) return undefined;
    return this.lanes.personal.shift() ?? this.lanes.mass.shift();
  }

  /** @returns how long to wait before the next one. */
  private async sendOne(mail: WaitingMail): Promise<number> {
    const startedAt = Date.now();
    try {
      const result = await mail.send();
      // The provider saw nothing of it: a demo school, or an address nobody reads.
      if (!result || result.skipped) return 0;
      if (!result.success && WORTH_ANOTHER_TRY.has(result.error ?? '')) return this.postpone(mail);
    } catch (err) {
      this.logger.error(`Mail not written: ${errorKind(err)}`);
      return 0;
    }
    return Math.max(PACE_MS - (Date.now() - startedAt), 0);
  }

  /** The refusal is for the whole platform: everything waits, not only this mail. */
  private postpone(mail: WaitingMail): number {
    const wait = RETRY_AFTER_MS[mail.refusals];
    if (wait === undefined) {
      this.logger.error(`Mail given up after ${mail.refusals + 1} refusals`);
      return PACE_MS;
    }
    this.lanes[mail.lane].unshift({ ...mail, refusals: mail.refusals + 1 });
    return wait;
  }
}

/** Never keeps a stopping server alive. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms).unref());
}
