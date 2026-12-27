import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MenuSkeleton } from '../menu-skeleton';

const lines = (container: HTMLElement) => container.querySelectorAll('.bg-night-active');

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the skeleton of the menu', () => {
  it('shows nothing for a menu that comes at once', () => {
    const { container } = render(<MenuSkeleton />);
    expect(container).toBeEmptyDOMElement();
  });

  it('draws six lines once the wait lasts, which a screen reader does not read', () => {
    const { container } = render(<MenuSkeleton />);

    act(() => void vi.advanceTimersByTime(200));

    expect(lines(container)).toHaveLength(6);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('stays still for somebody who asked for less movement', () => {
    const { container } = render(<MenuSkeleton />);
    act(() => void vi.advanceTimersByTime(200));

    for (const line of lines(container)) {
      expect(line.className).toContain('motion-safe:animate-pulse');
      expect(line.className).not.toMatch(/(^|\s)animate-pulse/);
    }
  });
});
