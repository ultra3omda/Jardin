'use client';

import { useErrorMessage } from '@/lib/api/use-error-message';

/** Why what was asked could not be done. It stays on the page: the reason takes time to read. */
export function Refusal({ error }: { error: unknown }): JSX.Element | null {
  const errorMessage = useErrorMessage();
  if (!error) return null;
  return (
    <p
      role="alert"
      className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
    >
      {errorMessage(error)}
    </p>
  );
}
