import { Skeleton } from '@/components/ui/skeleton';

interface WaitingLinesProps {
  /** What is on its way, for screen readers. */
  label: string;
  /** Once the wait has lasted long enough to be seen (`useDelayedFlag`). */
  isShown: boolean;
}

/** Two lines to the shape of the list that is coming: no wheel in the page. */
export function WaitingLines({ label, isShown }: WaitingLinesProps) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-3">
      {isShown && (
        <>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </>
      )}
    </div>
  );
}
