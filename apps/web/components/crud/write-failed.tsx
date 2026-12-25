'use client';

import type { ReactNode } from 'react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { mayBeRecorded } from '@/lib/api/money-write';

import { NotSaved } from './not-saved';

interface Props {
  /** Said when the API refused: « La facture n'est pas créée. ». Its reason follows. */
  what: string;
  /** Said when no answer came: it may be done all the same, and where to look before trying again. */
  maybe: ReactNode;
  error: unknown;
}

/** Why something about money is not recorded, or that nobody knows whether it is. */
export function WriteFailed({ what, maybe, error }: Props) {
  if (!mayBeRecorded(error)) return <NotSaved what={what} error={error} />;
  return (
    <Alert variant="destructive">
      <AlertDescription>{maybe}</AlertDescription>
    </Alert>
  );
}
