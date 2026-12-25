import { useTranslations } from 'next-intl';

import type { InviteStatus } from '@/lib/api/admin-tenants';
import { cn } from '@/lib/utils';

/** Where a school stands with the person who will direct it. */
export type DirectionState = 'active' | 'invited' | 'expired' | 'missing';

const TONES: Record<DirectionState, string> = {
  active: 'bg-emerald-100 text-emerald-800',
  invited: 'bg-amber-100 text-amber-800',
  expired: 'bg-rose-100 text-rose-800',
  missing: 'bg-muted text-muted-foreground',
};

/** `isDirected`: somebody already uses Klasso at the head of the school. */
export function directionState(isDirected: boolean, invitation: InviteStatus): DirectionState {
  if (isDirected) return 'active';
  if (invitation === 'pending') return 'invited';
  return invitation === 'expired' ? 'expired' : 'missing';
}

export function DirectionBadge({ state }: { state: DirectionState }) {
  const t = useTranslations('schools.direction');
  return (
    <span
      className={cn(
        'inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
        TONES[state],
      )}
    >
      {t(state)}
    </span>
  );
}
