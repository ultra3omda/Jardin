import type { InviteStatus } from '@/lib/api/admin-tenants';
import { cn } from '@/lib/utils';

/** Where a school stands with the person who will direct it. */
export type DirectionState = 'active' | 'invited' | 'expired' | 'missing';

const STATES: Record<DirectionState, { label: string; tone: string }> = {
  active: { label: 'Direction active', tone: 'bg-emerald-100 text-emerald-800' },
  invited: { label: 'Invitation en attente', tone: 'bg-amber-100 text-amber-800' },
  expired: { label: 'Invitation expirée', tone: 'bg-rose-100 text-rose-800' },
  missing: { label: 'Pas de directeur', tone: 'bg-muted text-muted-foreground' },
};

/** `isDirected`: somebody already uses Klasso at the head of the school. */
export function directionState(isDirected: boolean, invitation: InviteStatus): DirectionState {
  if (isDirected) return 'active';
  if (invitation === 'pending') return 'invited';
  return invitation === 'expired' ? 'expired' : 'missing';
}

export function DirectionBadge({ state }: { state: DirectionState }) {
  const { label, tone } = STATES[state];
  return (
    <span
      className={cn(
        'inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
        tone,
      )}
    >
      {label}
    </span>
  );
}
