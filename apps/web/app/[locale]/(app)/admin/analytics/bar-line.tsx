/** A bar is drawn in hundredths of the width of its track. */
const WHOLE = 100;

interface BarLineProps {
  name: string;
  /** Written out already, at the end of the line: a bar never stands for a figure alone. */
  value: string;
  /** From 0 to 1: the longest bar of its list has 1. */
  share: number;
  /** The whole line in one sentence, when a screen reader needs more than name and figure. */
  said?: string;
}

/**
 * A line of a horizontal chart: a name, its figure, and the bar in the colour of the action
 * (design-system/klasso/pages/console-klasso.md). Nothing moves: the bar is drawn once.
 */
export function BarLine({ name, value, share, said }: BarLineProps) {
  return (
    <li>
      {said && <span className="sr-only">{said}</span>}
      <div aria-hidden={said ? 'true' : undefined} className="flex justify-between gap-4 text-sm">
        <span className="min-w-0 break-words text-foreground">{name}</span>
        <span className="shrink-0 font-semibold tabular-nums text-foreground">{value}</span>
      </div>
      <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-sunken">
        <div className="h-2 rounded-full bg-primary" style={{ width: `${share * WHOLE}%` }} />
      </div>
    </li>
  );
}
