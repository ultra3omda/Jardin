import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, FormSheet, Text, haptic } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { HR_KEY } from '@/lib/api/hr';
import { useSendOnce } from '@/lib/api/use-send-once';

const MAX_LENGTH = 500;

type FooterProps = ComponentProps<typeof SheetFooter>;

interface ReasonSheetProps extends Pick<FooterProps, 'cancelLabel' | 'destructive'> {
  /** The question: « Refuser ce congé ? » */
  title: string;
  /** What is about to change, and who reads the reason. */
  description: string;
  /** Name of the field: « Motif du refus ». */
  label: string;
  confirmLabel: string;
  act: (reason: string) => Promise<unknown>;
  onClose: () => void;
}

/** Asks for a reason that the employee will read, then acts. A failure is said in the sheet. */
export function ReasonSheet({
  title,
  description,
  label,
  confirmLabel,
  act,
  onClose,
  ...footer
}: ReasonSheetProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [isMissing, setMissing] = useState(false);
  const acting = useMutation({
    mutationFn: act,
    onSuccess: () => {
      haptic('success');
      void queryClient.invalidateQueries({ queryKey: HR_KEY });
      onClose();
    },
  });
  const send = useSendOnce(acting.mutateAsync);

  function submit() {
    const given = reason.trim();
    setMissing(!given);
    if (given) send(given);
  }

  return (
    <FormSheet
      visible
      title={title}
      onClose={onClose}
      isBusy={acting.isPending}
      footer={
        <SheetFooter
          submitLabel={confirmLabel}
          onSubmit={submit}
          onCancel={onClose}
          saving={acting}
          {...footer}
        />
      }
    >
      <Text style={{ marginBottom: 16 }}>{description}</Text>
      <FormField
        label={label}
        required
        value={reason}
        onChangeText={setReason}
        error={isMissing ? t('hr.problems.reason') : undefined}
        multiline
        maxLength={MAX_LENGTH}
      />
    </FormSheet>
  );
}
