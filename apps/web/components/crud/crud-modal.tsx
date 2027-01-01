import { Modal, type ModalProps } from '@/components/ui/modal';

export type CrudModalProps = Pick<
  ModalProps,
  'open' | 'title' | 'description' | 'onClose' | 'dismissible' | 'isBusy' | 'children'
>;

/** The dialog of the list pages: a `Modal` around a create or edit form. */
export function CrudModal(props: CrudModalProps) {
  return <Modal {...props} />;
}
