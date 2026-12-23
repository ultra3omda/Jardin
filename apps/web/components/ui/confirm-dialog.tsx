'use client';

import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';

export interface ConfirmDialogProps {
  open: boolean;
  /** Short, action-oriented title (e.g. "Supprimer cet élève ?"). */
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
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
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
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant={destructive ? 'destructive' : 'default'}
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? 'Veuillez patienter…' : confirmLabel}
        </Button>
      </ModalActions>
    </Modal>
  );
}
