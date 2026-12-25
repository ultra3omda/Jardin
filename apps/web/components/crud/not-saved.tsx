'use client';

import { useErrorMessage } from '@/lib/api/use-error-message';
import { bringIntoView } from '@/lib/ui/bring-into-view';

interface NotSavedProps {
  what: string;
  error: unknown;
  /** For one under a button that scrolls with the form, and not in the bar at its bottom. */
  comesIntoView?: boolean;
}

/** Says that what is on the screen is not stored, and why. Nothing when there was no failure. */
export function NotSaved({ what, error, comesIntoView = false }: NotSavedProps) {
  const errorMessage = useErrorMessage();
  if (!error) return null;
  return (
    <p
      ref={comesIntoView ? bringIntoView : undefined}
      role="alert"
      className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      <strong className="font-semibold">{what}</strong> {errorMessage(error)}
    </p>
  );
}
