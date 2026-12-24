import { act, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CountUp } from '../count-up';

/** jsdom has no IntersectionObserver: the test says when the figure enters the screen. */
let report: (isIntersecting: boolean) => void;
const observe = vi.fn();

beforeEach(() => {
  observe.mockClear();
  class ObserverStub {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      report = (isIntersecting) => act(() => callback([{ isIntersecting }]));
    }
    observe = observe;
    disconnect = vi.fn();
  }
  vi.stubGlobal('IntersectionObserver', ObserverStub);
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('CountUp', () => {
  it('sends the real figure in the page, before any script runs', () => {
    expect(renderToString(<CountUp to={186} suffix="%" />).replace(/<[^>]*>/g, '')).toBe('186%');
  });

  it('keeps the real figure as long as it is off screen', () => {
    render(<CountUp to={186} prefix="~" className="font-mono" />);
    report(false);
    expect(screen.getByText('~186')).toHaveClass('font-mono');
  });

  it('counts up to the figure when it scrolls into view', () => {
    render(<CountUp to={186} duration={600} />);
    report(false);
    report(true);
    wait(100);
    const halfway = Number(document.body.textContent);
    expect(halfway).toBeGreaterThan(0);
    expect(halfway).toBeLessThan(186);
    wait(600);
    expect(screen.getByText('186')).toBeInTheDocument();
  });

  it('does not move a figure that is already on screen when the page opens', () => {
    render(<CountUp to={186} />);
    report(true);
    wait(100);
    expect(screen.getByText('186')).toBeInTheDocument();
  });

  it('does not move for someone who asked for less motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
    render(<CountUp to={186} />);
    expect(observe).not.toHaveBeenCalled();
    expect(screen.getByText('186')).toBeInTheDocument();
  });

  it('shows the figure in a browser without IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render(<CountUp to={186} />);
    expect(screen.getByText('186')).toBeInTheDocument();
  });
});
