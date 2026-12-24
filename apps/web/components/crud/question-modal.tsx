'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import { useMoneyWrite } from '@/lib/api/money-write';
import { useToast } from '@/lib/ui/use-toast';

import { NotSaved } from './not-saved';
import { useSendOnce } from './use-send-once';

interface Props {
  /** « Annuler la facture 2026-000123 ? ». */
  question: string;
  consequence: string;
  /** The button, and what it leads to: « Annuler la facture », then « Facture annulée. ». */
  action: string;
  act: (token: string) => Promise<unknown>;
  done: string;
  notDone: string;
  onClose: () => void;
}

/** Asks before taking back something about money. A refusal is explained where it was asked. */
export function QuestionModal({
  question,
  consequence,
  action,
  act,
  done,
  notDone,
  onClose,
}: Props) {
  const t = useTranslations('common');
  const toast = useToast();
  const write = useMoneyWrite<void, unknown>(act);
  const confirm = useSendOnce<void>(async () => {
    await write.mutateAsync();
    toast.success(done);
    onClose();
  });

  return (
    <Modal
      open
      size="sm"
      title={question}
      description={consequence}
      onClose={onClose}
      dismissible={!write.isPending}
      closeButton={false}
    >
      <NotSaved what={notDone} error={write.error} />
      <ModalActions>
        <Button type="button" variant="outline" disabled={write.isPending} onClick={onClose}>
          {t('back')}
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={write.isPending}
          onClick={() => confirm()}
        >
          {write.isPending ? t('pleaseWait') : action}
        </Button>
      </ModalActions>
    </Modal>
  );
}
