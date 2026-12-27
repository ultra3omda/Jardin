import type { PictoName } from '@/components/pictos/drawings';
import { Picto } from '@/components/pictos/picto';

/** The edge of a door 56 wide and 64 high, from one foot to the other. */
const DOOR = 'M4 62V28a24 24 0 0 1 48 0v34';
/** The length given to that edge, so that a share is written as a percentage of it. */
const WHOLE = 100;

interface Props {
  picto: PictoName;
  /** From 0 to 1. Left out, the figure is a part of nothing: the door has no edge to fill. */
  share?: number;
}

/**
 * The sign of a figure in its door, on the colour of its card. When the figure is a part of a
 * whole, the edge of the door fills up as it does. The number beside it says the same.
 */
export function ArchGauge({ picto, share }: Props) {
  return (
    <span
      aria-hidden="true"
      className="relative flex h-16 w-14 shrink-0 items-center justify-center"
    >
      <svg
        viewBox="0 0 56 64"
        className="absolute inset-0 h-full w-full stroke-current rtl:-scale-x-100"
      >
        <path d={`${DOOR}z`} className="fill-card stroke-none" />
        {share !== undefined && (
          <g fill="none" strokeWidth={4} strokeLinecap="round">
            <path d={DOOR} strokeOpacity={0.16} />
            {share > 0 && (
              <path
                d={DOOR}
                pathLength={WHOLE}
                strokeDasharray={`${share * WHOLE} ${WHOLE}`}
                data-share={share}
              />
            )}
          </g>
        )}
      </svg>
      <Picto name={picto} className="relative mt-1 h-8 w-8" />
    </span>
  );
}
