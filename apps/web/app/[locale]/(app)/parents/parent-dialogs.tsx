'use client';

import { useTranslations } from 'next-intl';

import { CloseAccountDialog } from '@/components/accounts/close-account-dialog';
import { CreateAccountDialog } from '@/components/accounts/create-account-dialog';
import { updateParent, type ParentAccount } from '@/lib/api/parents';
import { createParent } from '@/lib/api/staff';

import { EditParentDialog } from './edit-parent-dialog';
import { ManageChildrenModal } from './manage-children-modal';

/** What the direction is about to do. */
export type ParentQuestion =
  | { kind: 'create' }
  | { kind: 'edit' | 'children' | 'close'; parent: ParentAccount };

interface Props {
  question: ParentQuestion;
  onClose: () => void;
}

export function ParentDialogs({ question, onClose }: Props) {
  const t = useTranslations('parents');
  const tAccounts = useTranslations('accounts');
  if (question.kind === 'create') {
    return (
      <CreateAccountDialog
        title={t('add')}
        create={createParent}
        refresh="parents"
        onClose={onClose}
      />
    );
  }

  const { kind, parent } = question;
  if (kind === 'edit') return <EditParentDialog parent={parent} onClose={onClose} />;
  if (kind === 'children') return <ManageChildrenModal parent={parent} onClose={onClose} />;
  return (
    <CloseAccountDialog
      name={`${parent.firstName} ${parent.lastName}`}
      consequence={tAccounts('closeText.parents')}
      close={(token) => updateParent(token, parent.id, { isActive: false })}
      refresh={['parents', 'parent-relations']}
      onClose={onClose}
    />
  );
}
