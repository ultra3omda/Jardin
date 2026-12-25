import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** The same state has the same colour on an invoice and on a fee. */
const TONES = {
  waiting: 'bg-yellow-100 text-yellow-800',
  partly: 'bg-blue-100 text-blue-800',
  paid: 'bg-green-100 text-green-800',
  late: 'bg-red-100 text-red-800',
  over: 'bg-slate-100 text-slate-700',
};

export type StateTone = keyof typeof TONES;

/** Where money stands, in a word or two. */
export function StateBadge({ tone, children }: { tone: StateTone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}
