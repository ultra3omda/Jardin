import type { ReactNode } from 'react';

/** Up one side, round the arch, down the other, in shares of the box (see `.door`). */
const HORSESHOE = 'M .08 1 L .08 .617 A .5 .4 0 1 1 .92 .617 L .92 1 Z';

/**
 * The door of a Tunisian school: a horseshoe arch, wider than its uprights. It is the one shape
 * of the public site that is not a rectangle, and it frames the top of the home page only.
 */
export function Door({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <svg aria-hidden width="0" height="0" className="absolute">
        <clipPath id="landing-door" clipPathUnits="objectBoundingBox">
          <path d={HORSESHOE} />
        </clipPath>
      </svg>
      <div className="door bg-primary p-2.5 sm:p-3">
        <div className="door h-full w-full">{children}</div>
      </div>
    </div>
  );
}
