'use client';

import { GradeInInk } from './grade-in-ink';

/**
 * A mark over its scale; a plain dash without one. It was a coloured badge; a mark is now written
 * in ink (`GradeInInk`), and this name stays for the pages that are not converted yet.
 */
export function GradeBadge({ value, outOf = 20 }: { value: number | null; outOf?: number }) {
  return <GradeInInk value={value} outOf={outOf} />;
}
