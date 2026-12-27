import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MESSAGES, renderInLocale } from '@/lib/test-utils/render-in-locale';

import { PageLoader } from '../session-gate';

const wheel = () => screen.getByRole('status').querySelector('.motion-safe\\:animate-spin');

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the wait before the entry', () => {
  it('is said to a screen reader at once', () => {
    renderInLocale(<PageLoader />, 'fr');
    expect(screen.getByRole('status')).toHaveTextContent(MESSAGES.fr.common.loading);
  });

  it('shows the paper and the mark of Klasso, and no wheel during the first second', () => {
    renderInLocale(<PageLoader />, 'fr');
    expect(screen.getByRole('status')).toHaveClass('bg-page');
    expect(wheel()).toHaveClass('invisible');

    act(() => void vi.advanceTimersByTime(900));
    expect(wheel()).toHaveClass('invisible');

    act(() => void vi.advanceTimersByTime(200));
    expect(wheel()).not.toHaveClass('invisible');
  });
});
