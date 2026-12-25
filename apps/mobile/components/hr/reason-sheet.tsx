import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { FormField, FormSheet, colors } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { HR_KEY } from '@/lib/api/hr';
import { useSendOnce } from '@/lib/api/use-send-once';

const MAX_LENGTH = 500;

interface ReasonSheetProps {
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
}: ReasonSheetProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [isMissing, setMissing] = useState(false);
  const acting = useMutation({
    mutationFn: act,
    onSuccess: () => {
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
        />
      }
    >
      <Text style={{ fontSize: 14, lineHeight: 20, color: colors.ink[700], marginBottom: 14 }}>
        {description}
      </Text>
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
