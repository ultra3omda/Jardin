import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { Button, Notice, Text, haptic, semantic, useToast } from '@klasso/ui-mobile';
import type { RollCallState } from '@/lib/api/attendance';

interface SaveBarProps {
  rollCall: RollCallState;
  /** The roll call of that day was saved before: saving it again corrects it. */
  isRecorded: boolean;
}

const BAR: ViewStyle = {
  gap: 8,
  paddingHorizontal: 16,
  paddingVertical: 12,
  borderTopWidth: 1,
  borderTopColor: semantic.hairline,
  backgroundColor: semantic.page,
};

/**
 * The one action of the roll call, held at the bottom of the screen whatever the length of the
 * class. What is not saved, and why a save was refused, are said just above it: nothing is lost.
 */
export function SaveBar({ rollCall, isRecorded }: SaveBarProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const { unsavedCount, save, isSaving, saveError } = rollCall;

  /** Says that the roll call is saved, when something was: a save with nothing to send is silent. */
  function saved(sentCount: number) {
    if (sentCount === 0) return;
    haptic('success');
    toast.show({ message: t('rollCall.saved') });
  }

  return (
    <View style={BAR}>
      {saveError ? (
        <Notice role="negative" accessibilityRole="alert">
          {t('rollCall.notSaved', { reason: saveError.message })}
        </Notice>
      ) : null}
      {unsavedCount > 0 ? (
        <Text variant="hint" tone="muted">
          {t('common.unsaved', { count: unsavedCount })}
        </Text>
      ) : null}
      <Button
        label={t(isRecorded ? 'rollCall.update' : 'rollCall.save')}
        onPress={() => save(saved)}
        loading={isSaving}
      />
    </View>
  );
}
