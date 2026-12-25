'use client';

import { useEffect, useRef, useState } from 'react';

interface CountUpProps {
  to: number;
  duration?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

/**
 * CountUp — counts 0 → `to` when the figure scrolls into view.
 *
 * The page is sent with the real figure, which stays until the count starts: it is right
 * without JavaScript, for a search engine and for a screen reader. No count for a figure
 * already on screen when the page opens, nor under prefers-reduced-motion.
 * Uses western numerals only (locked decision D26 — no Intl.NumberFormat).
 */
export function CountUp({
  to,
  duration = 600,
  suffix = '',
  prefix = '',
  className = '',
}: CountUpProps) {
  const [value, setValue] = useState(to);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const lessMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!el || lessMotion || !window.IntersectionObserver) return;

    let frame = 0;
    let wasOffScreen = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        wasOffScreen = true;
        return;
      }
      observer.disconnect();
      if (!wasOffScreen) return;
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, Math.max(0, now - start) / duration);
        const eased = 1 - (1 - t) * (1 - t);
        setValue(Math.round(to * eased));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [to, duration]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {value}
      {suffix}
    </span>
  );
}
