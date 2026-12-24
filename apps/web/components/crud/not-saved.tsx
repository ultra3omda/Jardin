'use client';

import { useErrorMessage } from '@/lib/api/use-error-message';

/** Says that what is on the screen is not stored, and why. Nothing when there was no failure. */
export function NotSaved({ what, error }: { what: string; error: unknown }) {
  const errorMessage = useErrorMessage();
  if (!error) return null;
  return (
    <p
      role="alert"
      className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      <strong className="font-semibold">{what}</strong> {errorMessage(error)}
    </p>
  );
}
