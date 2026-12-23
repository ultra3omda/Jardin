import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MESSAGES_PER_MINUTE, MessageQuota } from './message-quota';

describe('MessageQuota', () => {
  let quota: MessageQuota;

  beforeEach(() => {
    vi.useFakeTimers();
    quota = new MessageQuota();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function use(times: number): void {
    for (let i = 0; i < times; i += 1) expect(quota.take('writer')).toBe(true);
  }

  it('counts each person apart', () => {
    use(MESSAGES_PER_MINUTE);

    expect(quota.take('writer')).toBe(false);
    expect(quota.take('somebody-else')).toBe(true);
  });

  it('frees a place a minute after each message, whatever was refused meanwhile', () => {
    use(1);
    vi.advanceTimersByTime(30_000);
    use(MESSAGES_PER_MINUTE - 1);
    expect(quota.take('writer')).toBe(false);

    vi.advanceTimersByTime(30_000);

    use(1);
    expect(quota.take('writer')).toBe(false);
  });
});
