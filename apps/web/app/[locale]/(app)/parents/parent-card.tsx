import { Pencil, UserX, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { useEmailText } from '@/components/accounts/use-email-text';
import { WriteButton } from '@/components/messages/write-button';
import { PhoneLink } from '@/components/ui/phone-link';
import { RowMenu } from '@/components/ui/row-menu';
import { updateParent, type ParentAccount } from '@/lib/api/parents';
import { useFormats } from '@/lib/i18n/use-formats';
import { initialsOf } from '@/lib/ui/initials';
import { cn } from '@/lib/utils';

import type { ParentQuestion } from './parent-dialogs';

interface Props {
  parent: ParentAccount;
  canManage: boolean;
  onAsk: (question: ParentQuestion) => void;
}

/** One parent, as a line of the list: who it is and how to reach them, then what can be done. */
export function ParentCard({ parent, canManage, onAsk }: Props) {
  const t = useTranslations('parents');
  const emailText = useEmailText();
  const { dayOf } = useFormats();
  const name = `${parent.firstName} ${parent.lastName}`;
  const isClosed = parent.deletedAt !== null;
  return (
    <li
      // The first of the next lines takes the focus from the button that showed it.
      tabIndex={-1}
      className={cn(
        'flex scroll-mb-4 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
        isClosed && 'bg-sunken',
      )}
    >
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
      >
        {initialsOf(parent.firstName, parent.lastName)}
      </span>
      <div className="min-w-0 flex-1 basis-64 space-y-0.5">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn('text-base font-medium', !isClosed && 'text-foreground')}>
            {name}
          </span>
          {isClosed && <ClosedAccountBadge />}
        </p>
        <p className="break-words">{emailText(parent.email)}</p>
        <p className="flex flex-wrap gap-x-3 tabular-nums">
          {parent.phone && <PhoneLink number={parent.phone} />}
          <span>{t('registeredOn', { day: dayOf(parent.createdAt) })}</span>
        </p>
      </div>
      <div className="flex items-center gap-1">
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
  return (
    <RowMenu
      name={name}
      actions={[
        {
          label: t('manageChildren'),
          icon: Users,
          onSelect: () => onAsk({ kind: 'children', parent }),
        },
        { label: tCommon('edit'), icon: Pencil, onSelect: () => onAsk({ kind: 'edit', parent }) },
        {
          label: tAccounts('close'),
          icon: UserX,
          onSelect: () => onAsk({ kind: 'close', parent }),
          isDestructive: true,
        },
      ]}
    />
  );
}
