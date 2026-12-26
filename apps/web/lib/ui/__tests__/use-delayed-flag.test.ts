import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useDelayedFlag } from '../use-delayed-flag';

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

function loading(isLoading: boolean, options?: Parameters<typeof useDelayedFlag>[1]) {
  return renderHook(({ on }: { on: boolean }) => useDelayedFlag(on, options), {
    initialProps: { on: isLoading },
  });
}

describe('useDelayedFlag', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('says nothing for the first 150 ms: a quick answer shows no skeleton at all', () => {
    const { result, rerender } = loading(true);
    expect(result.current).toBe(false);

    wait(149);
    expect(result.current).toBe(false);

    rerender({ on: false });
    wait(1_000);
    expect(result.current).toBe(false);
  });

  it('says so once the wait has lasted 150 ms', () => {
    const { result } = loading(true);

    wait(150);

    expect(result.current).toBe(true);
  });

  it('then stays at least 300 ms, so that the skeleton does not flash', () => {
    const { result, rerender } = loading(true);
    wait(150);

    rerender({ on: false });
    expect(result.current).toBe(true);
    wait(299);
    expect(result.current).toBe(true);
    wait(1);
    expect(result.current).toBe(false);
  });

  it('counts those 300 ms from the moment it showed, not from the answer', () => {
    const { result, rerender } = loading(true);
    wait(150 + 200);

    rerender({ on: false });
    wait(99);
    expect(result.current).toBe(true);
    wait(1);
    expect(result.current).toBe(false);
  });

  it('goes away at once when it has been seen long enough', () => {
    const { result, rerender } = loading(true);
    wait(150 + 300);

    rerender({ on: false });

    expect(result.current).toBe(false);
  });

  it('stays through a second wait that starts before it left', () => {
    const { result, rerender } = loading(true);
    wait(150);
    rerender({ on: false });
    wait(100);

    rerender({ on: true });
    wait(5_000);

    expect(result.current).toBe(true);
  });

  it('waits again before the next one', () => {
    const { result, rerender } = loading(true);
    wait(150 + 300);
    rerender({ on: false });

    rerender({ on: true });
    wait(149);
    expect(result.current).toBe(false);
    wait(1);
    expect(result.current).toBe(true);
  });

  it('takes other durations', () => {
    const { result, rerender } = loading(true, { delayMs: 50, minMs: 500 });
    wait(50);
    expect(result.current).toBe(true);

    rerender({ on: false });
    wait(499);
    expect(result.current).toBe(true);
    wait(1);
    expect(result.current).toBe(false);
  });

  it('leaves no timer behind a screen that is closed', () => {
    const { unmount } = loading(true);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
