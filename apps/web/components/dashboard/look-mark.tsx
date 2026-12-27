import type { Look } from '@/lib/dashboard/figure-looks';
import { cn } from '@/lib/utils';

/** The sign of a subject on its tint. The words beside it say the same: it is for the eyes. */
export function LookMark({ look: { icon: Icon, tint } }: { look: Look }) {
  return (
    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', tint)}>
      <Icon className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}
