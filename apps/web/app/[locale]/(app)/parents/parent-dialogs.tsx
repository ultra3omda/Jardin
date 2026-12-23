'use client';

import { CreateAccountDialog } from '@/components/accounts/create-account-dialog';
import { ConfirmAction } from '@/components/crud/confirm-action';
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
  if (question.kind === 'create') {
    return (
      <CreateAccountDialog
        title="Ajouter un parent"
        create={createParent}
        refresh="parents"
        onClose={onClose}
      />
    );
  }

  const { kind, parent } = question;
  if (kind === 'edit') return <EditParentDialog parent={parent} onClose={onClose} />;
  if (kind === 'children') return <ManageChildrenModal parent={parent} onClose={onClose} />;
  const name = `${parent.firstName} ${parent.lastName}`;
  return (
    <ConfirmAction
      title={`Désactiver le compte de ${name} ?`}
      description="Cette personne ne pourra plus se connecter ni suivre ses enfants. Les liens avec eux sont gardés, et vous pourrez réactiver le compte."
      confirmLabel="Désactiver"
      destructive
      action={(token) => updateParent(token, parent.id, { isActive: false })}
      refresh={['parents', 'parent-relations']}
      done={`Le compte de ${name} est désactivé.`}
      onClose={onClose}
    />
  );
}
