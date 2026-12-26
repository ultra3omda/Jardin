import { Loader2 } from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';

/** Holds the place of a step that is on its way. */
export function WaitingCard({ children }: { children: string }) {
  return (
    <Card>
      <CardContent
        role="status"
        aria-busy="true"
        className="flex items-center gap-2 pt-6 text-sm text-muted-foreground sm:pt-6"
      >
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        {children}
      </CardContent>
    </Card>
  );
}
