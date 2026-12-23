import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { Button } from '@/components/ui/button';
import { updateParent, type ParentAccount } from '@/lib/api/parents';
import { formatEventDay } from '@/lib/ui/format-day';
import { cn } from '@/lib/utils';

import type { ParentQuestion } from './parent-dialogs';

const ACTIONS = [
  { kind: 'children', label: 'Gérer les enfants' },
  { kind: 'edit', label: 'Modifier' },
  { kind: 'close', label: 'Désactiver' },
] as const;

interface Props {
  parent: ParentAccount;
  canManage: boolean;
  onAsk: (question: ParentQuestion) => void;
}

export function ParentCard({ parent, canManage, onAsk }: Props) {
  const name = `${parent.firstName} ${parent.lastName}`;
  const isClosed = parent.deletedAt !== null;
  return (
    <li
      className={cn(
        'flex flex-col gap-1 rounded-lg border p-4 text-sm text-muted-foreground',
        isClosed ? 'bg-muted/40' : 'bg-card',
      )}
    >
      <p className={cn('text-base font-semibold', !isClosed && 'text-navy-900')}>{name}</p>
      <p className="break-words">{parent.email}</p>
      {parent.phone && <p dir="ltr">{parent.phone}</p>}
      <p className="text-xs">Inscrit le {formatEventDay(parent.createdAt)}</p>
      {isClosed && (
        <p>
          <ClosedAccountBadge />
        </p>
      )}
      {canManage && (
        <div className="mt-auto flex flex-wrap gap-2 pt-3">
          {isClosed ? (
            <ReopenButton
              name={name}
              reopen={(token) => updateParent(token, parent.id, { isActive: true })}
              refresh={['parents', 'parent-relations']}
            />
          ) : (
            ACTIONS.map(({ kind, label }) => (
              <Button
                key={kind}
                type="button"
                variant="outline"
                size="sm"
                aria-label={`${label}, ${name}`}
                onClick={() => onAsk({ kind, parent })}
              >
                {label}
              </Button>
            ))
          )}
        </div>
      )}
    </li>
  );
}
