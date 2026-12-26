'use client';

import { Notice } from '@/components/ui/notice';
import { useErrorMessage } from '@/lib/api/use-error-message';

/** Why what was asked could not be done. It stays on the page: the reason takes time to read. */
export function Refusal({ error }: { error: unknown }): JSX.Element | null {
  const errorMessage = useErrorMessage();
  if (!error) return null;
  return <Notice role="negative">{errorMessage(error)}</Notice>;
}
