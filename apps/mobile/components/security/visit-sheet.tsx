import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { FormField, FormSheet, colors } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { VISITOR_LOGS_KEY, createVisitorLog } from '@/lib/api/security';
import { useSendOnce } from '@/lib/api/use-send-once';

/** The longest texts the API takes. */
const MAX_NAME_LENGTH = 160;
const MAX_REASON_LENGTH = 300;
const MAX_BADGE_LENGTH = 40;

/** Records somebody who comes in now. */
export function VisitSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [visitorName, setVisitorName] = useState('');
  const [reason, setReason] = useState('');
  const [badgeNumber, setBadgeNumber] = useState('');
  const [isNameMissing, setNameMissing] = useState(false);

  const saving = useMutation({
    mutationFn: createVisitorLog,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: VISITOR_LOGS_KEY });
      onClose();
    },
  });
  const send = useSendOnce(saving.mutateAsync);

  function submit() {
    const name = visitorName.trim();
    setNameMissing(!name);
    if (!name) return;
    send({
      visitorName: name,
      reason: reason.trim() || undefined,
      badgeNumber: badgeNumber.trim() || undefined,
      checkInAt: new Date().toISOString(),
    });
  }

  return (
    <FormSheet
      visible
      title={t('security.newVisitor')}
      onClose={onClose}
      isBusy={saving.isPending}
      footer={
        <SheetFooter
          submitLabel={t('common.save')}
          onSubmit={submit}
          onCancel={onClose}
          saving={saving}
        />
      }
    >
      <FormField
        label={t('security.visitorName')}
        required
        value={visitorName}
        onChangeText={setVisitorName}
        error={isNameMissing ? t('fields.needed.name') : undefined}
        maxLength={MAX_NAME_LENGTH}
        placeholder={t('security.visitorExample')}
      />
      <FormField
        label={t('security.reason')}
        value={reason}
        onChangeText={setReason}
        maxLength={MAX_REASON_LENGTH}
        placeholder={t('security.reasonExample')}
      />
      <FormField
        label={t('security.badge')}
        value={badgeNumber}
        onChangeText={setBadgeNumber}
        maxLength={MAX_BADGE_LENGTH}
        placeholder={t('fields.optional')}
      />
      <Text style={{ fontSize: 12, color: colors.ink[500] }}>{t('security.timeIsNow')}</Text>
    </FormSheet>
  );
}
