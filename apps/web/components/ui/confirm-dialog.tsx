'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';

export interface ConfirmDialogProps {
  open: boolean;
  /** The question, with what it is about: « Supprimer la ligne Nord ? ». */
  title: string;
  /** Optional body explaining the consequence. */
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for irreversible / destructive actions. */
  destructive?: boolean;
  /** Disables both buttons + shows a pending label while the action runs. */
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmation dialog for destructive or consequential actions (delete, bulk
 * ops, class promotion…). Built on Modal, so callers get its focus and keyboard
 * behaviour for free. It cannot be dismissed while the action runs.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const t = useTranslations('common');
  return (
    <Modal
      open={open}
      size="sm"
      title={title}
      description={description}
      onClose={onCancel}
      dismissible={!loading}
      closeButton={false}
    >
      <ModalActions className="mt-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
          {cancelLabel ?? t('cancel')}
        </Button>
        <Button
          type="button"
          variant={destructive ? 'destructive' : 'default'}
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? t('pleaseWait') : (confirmLabel ?? t('confirm'))}
        </Button>
      </ModalActions>
    </Modal>
  );
}
