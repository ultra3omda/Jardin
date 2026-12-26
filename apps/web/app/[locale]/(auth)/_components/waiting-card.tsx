import { Skeleton } from '@/components/ui/skeleton';

/** Holds the place of a step that is on its way: its title, a sentence, a button. */
export function WaitingCard({ children }: { children: string }) {
  return (
    <div role="status" aria-busy="true" className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-8 w-2/3" />
        <p className="text-base leading-6 text-muted-foreground">{children}</p>
      </div>
      <Skeleton className="h-11 w-full rounded-md" />
    </div>
  );
}
