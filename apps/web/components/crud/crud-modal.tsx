import type { ReactNode } from 'react';

import { Modal } from '@/components/ui/modal';

export interface CrudModalProps {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  /** `false` for a long form: Escape and a press around the panel no longer lose the input. */
  dismissible?: boolean;
  children: ReactNode;
}

/** The dialog of the list pages: a `Modal` around a create or edit form. */
export function CrudModal(props: CrudModalProps) {
  return <Modal {...props} />;
}
