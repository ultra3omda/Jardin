import { useTranslations } from 'next-intl';

import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { useEmailText } from '@/components/accounts/use-email-text';
import { WriteButton } from '@/components/messages/write-button';
import { Button } from '@/components/ui/button';
import { PhoneLink } from '@/components/ui/phone-link';
import { updateParent, type ParentAccount } from '@/lib/api/parents';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

import type { ParentQuestion } from './parent-dialogs';

interface Props {
  parent: ParentAccount;
  canManage: boolean;
  onAsk: (question: ParentQuestion) => void;
}

export function ParentCard({ parent, canManage, onAsk }: Props) {
  const t = useTranslations('parents');
  const emailText = useEmailText();
  const { dayOf } = useFormats();
  const name = `${parent.firstName} ${parent.lastName}`;
  const isClosed = parent.deletedAt !== null;
  return (
    <li
      // The first of the next cards takes the focus from the button that showed it.
      tabIndex={-1}
      className={cn(
        'flex scroll-mb-4 flex-col gap-1 rounded-lg border p-4 text-sm text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        isClosed ? 'bg-muted/40' : 'bg-card',
      )}
    >
      <p className={cn('text-base font-semibold', !isClosed && 'text-navy-900')}>{name}</p>
      <p className="break-words">{emailText(parent.email)}</p>
      {parent.phone && (
        <p>
          <PhoneLink number={parent.phone} />
        </p>
      )}
      <p className="text-xs">{t('registeredOn', { day: dayOf(parent.createdAt) })}</p>
      {isClosed && (
        <p>
          <ClosedAccountBadge />
        </p>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        {!isClosed && <WriteButton to={parent.id} name={name} />}
        {canManage &&
          (isClosed ? (
            <ReopenButton
              name={name}
              reopen={(token) => updateParent(token, parent.id, { isActive: true })}
              refresh={['parents', 'parent-relations']}
            />
          ) : (
            <Corrections parent={parent} name={name} onAsk={onAsk} />
          ))}
      </div>
    </li>
  );
}

/** What the direction can change about an open account. */
function Corrections({ parent, name, onAsk }: Omit<Props, 'canManage'> & { name: string }) {
  const t = useTranslations('parents');
  const tAccounts = useTranslations('accounts');
  const tCommon = useTranslations('common');
  const actions = [
    { kind: 'children', label: t('manageChildren') },
    { kind: 'edit', label: tCommon('edit') },
    { kind: 'close', label: tAccounts('close') },
  ] as const;
  return actions.map(({ kind, label }) => (
    <Button
      key={kind}
      type="button"
      variant="outline"
      size="sm"
      aria-label={tCommon('labelled', { label, value: name })}
      onClick={() => onAsk({ kind, parent })}
    >
      {label}
    </Button>
  ));
}
