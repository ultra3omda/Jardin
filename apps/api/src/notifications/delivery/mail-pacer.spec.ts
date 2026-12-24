import { AsyncLocalStorage } from 'node:async_hooks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SendResult } from '../../common/email/resend.service';
import { MailPacer } from './mail-pacer';

const SENT: SendResult = { success: true };
const TOO_FAST: SendResult = { success: false, error: 'rate_limit_exceeded' };
const SECOND_MS = 1_000;
const MINUTE_MS = 60_000;

/** A mail provider that refuses more than `limit` requests within one second. */
function strictProvider(limit: number) {
  let calls: number[] = [];
  const accepted: string[] = [];
  let mostAtOnce = 0;
  let running = 0;

  return {
    accepted,
    mostAtOnce: () => mostAtOnce,
    send: (name: string) => async (): Promise<SendResult> => {
      running += 1;
      mostAtOnce = Math.max(mostAtOnce, running);
      calls = [...calls.filter((at) => at > Date.now() - SECOND_MS), Date.now()];
      const isRefused = calls.length > limit;
      await new Promise((resolve) => setTimeout(resolve, 50));
      running -= 1;
      if (isRefused) return TOO_FAST;
      accepted.push(name);
      return SENT;
    },
  };
}

describe('MailPacer', () => {
  let pacer: MailPacer;

  beforeEach(() => {
    vi.useFakeTimers();
    pacer = new MailPacer();
  });

  afterEach(() => {
    pacer.onModuleDestroy();
    vi.useRealTimers();
  });

  it('sends the mails of a whole school without going over the limit of the provider', async () => {
    const provider = strictProvider(5);
    const parents = Array.from({ length: 300 }, (_, index) => `parent ${index}`);

    for (const parent of parents) pacer.add('mass', provider.send(parent));
    await vi.advanceTimersByTimeAsync(2 * MINUTE_MS);

    expect(provider.accepted).toEqual(parents);
    expect(provider.mostAtOnce()).toBe(1);
  });

  it('sends the first one at once', async () => {
    const send = vi.fn().mockResolvedValue(SENT);

    pacer.add('personal', send);
    await vi.advanceTimersByTimeAsync(0);

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('tries again when the provider asks to slow down, and loses none', async () => {
    const refusedTwice = vi
      .fn()
      .mockResolvedValueOnce(TOO_FAST)
      .mockResolvedValueOnce(TOO_FAST)
      .mockResolvedValue(SENT);
    const next = vi.fn().mockResolvedValue(SENT);

    pacer.add('mass', refusedTwice);
    pacer.add('mass', next);
    await vi.advanceTimersByTimeAsync(SECOND_MS);
    expect(refusedTwice).toHaveBeenCalledTimes(1);
    expect(next).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(MINUTE_MS);
    expect(refusedTwice).toHaveBeenCalledTimes(3);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('gives a mail up after a few refusals, and goes on with the others', async () => {
    const neverAccepted = vi.fn().mockResolvedValue(TOO_FAST);
    const next = vi.fn().mockResolvedValue(SENT);

    pacer.add('mass', neverAccepted);
    pacer.add('mass', next);
    await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);

    expect(neverAccepted.mock.calls.length).toBeLessThan(10);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it.each(['validation_error', 'application_error'])(
    'does not send again after %s: the mail is wrong, or may have left',
    async (error) => {
      const send = vi.fn().mockResolvedValue({ success: false, error });

      pacer.add('mass', send);
      await vi.advanceTimersByTimeAsync(MINUTE_MS);

      expect(send).toHaveBeenCalledTimes(1);
    },
  );

  it('lets what concerns one person go before what is sent to a whole school', async () => {
    const order: string[] = [];
    const send = (name: string) => async () => {
      order.push(name);
      return SENT;
    };

    pacer.add('mass', send('announcement 1'));
    pacer.add('mass', send('announcement 2'));
    pacer.add('mass', send('announcement 3'));
    pacer.add('personal', send('absence'));
    await vi.advanceTimersByTimeAsync(MINUTE_MS);

    expect(order).toEqual(['announcement 1', 'absence', 'announcement 2', 'announcement 3']);
  });

  it.each([
    ['that do not have to leave any more', null],
    ['the provider never sees', { success: false, skipped: true }],
  ])('wastes no time on the mails %s', async (_, result) => {
    const send = vi.fn().mockResolvedValue(SENT);

    for (let index = 0; index < 100; index += 1) pacer.add('mass', async () => result);
    pacer.add('mass', send);
    await vi.advanceTimersByTimeAsync(SECOND_MS);

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('goes on after a mail that could not even be written', async () => {
    const send = vi.fn().mockResolvedValue(SENT);

    pacer.add('mass', () => Promise.reject(new Error('no such account')));
    pacer.add('mass', send);
    await vi.advanceTimersByTimeAsync(SECOND_MS);

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('writes each mail on behalf of the school that asked for it', async () => {
    const currentSchool = new AsyncLocalStorage<string>();
    const written: Array<string | undefined> = [];
    const write = async () => {
      written.push(currentSchool.getStore());
      return SENT;
    };

    currentSchool.run('school A', () => pacer.add('mass', write));
    currentSchool.run('school B', () => pacer.add('mass', write));
    pacer.add('mass', write);
    await vi.advanceTimersByTimeAsync(MINUTE_MS);

    expect(written).toEqual(['school A', 'school B', undefined]);
  });

  it('sends nothing more once the server stops', async () => {
    const send = vi.fn().mockResolvedValue(SENT);

    pacer.add('mass', async () => SENT);
    pacer.add('mass', send);
    await vi.advanceTimersByTimeAsync(0);
    pacer.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(MINUTE_MS);

    expect(send).not.toHaveBeenCalled();
  });
});
