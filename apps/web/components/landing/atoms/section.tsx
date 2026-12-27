import type { ReactNode } from 'react';

interface SectionProps {
  children: ReactNode;
  id?: string;
  alt?: boolean;
  bleed?: boolean;
  className?: string;
}

/**
 * Section — consistent vertical rhythm wrapper for landing sections.
 * 96px padding on desktop (py-24), 64px on mobile (py-16). Toggle `alt` to lay the section on
 * the sunken paper: two neighbours are then told apart without a line between them.
 */
export function Section({ children, id, alt = false, bleed = false, className = '' }: SectionProps) {
  const bg = alt ? 'bg-sunken' : 'bg-page';
  return (
    <section id={id} className={`relative isolate ${bg} py-16 sm:py-24 ${className}`}>
      <div className={`relative z-10 ${bleed ? '' : 'container mx-auto px-4 sm:px-6 lg:px-8'}`}>{children}</div>
    </section>
  );
}
