import { useState } from 'react';

import { FirstPasswordSheet } from '@/components/accounts/first-password-sheet';
import { NewAccountSheet } from '@/components/accounts/new-account-sheet';
import type { StaffMutationResult } from '@/lib/api/staff';

interface AddParentSheetProps {
  onClose: () => void;
  /** With the address of the new account, for the form of the pupil to choose it. */
  onCreated: (email: string) => void;
}

/** Opens the account of a parent without leaving the form of a new pupil. */
export function AddParentSheet({ onClose, onCreated }: AddParentSheetProps) {
  const [created, setCreated] = useState<StaffMutationResult | null>(null);
  if (created) return <FirstPasswordSheet account={created} onClose={onClose} />;
  return (
    <NewAccountSheet
      kind="parents"
      onClose={onClose}
      onCreated={(account) => {
        setCreated(account);
        onCreated(account.email);
      }}
    />
  );
}
