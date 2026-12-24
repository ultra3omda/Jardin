import { AlertCircle } from 'lucide-react';
import type { ReactNode } from 'react';

import { Alert, AlertDescription } from '@/components/ui/alert';

/** Why it did not work, read out at once, and the way out when there is one. */
export function Refusal({ children }: { children: ReactNode }) {
  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" aria-hidden="true" />
      <AlertDescription className="space-y-2">{children}</AlertDescription>
    </Alert>
  );
}
