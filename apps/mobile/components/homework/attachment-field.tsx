import { RADIUS_PX, TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { Icon, Tap, Text, semantic } from '@klasso/ui-mobile';
import { FileRefused } from '@/components/school-life/file-refused';
import { pickAndUploadAttachment } from '@/lib/api/homework';

interface AttachmentFieldProps {
  /** Where the file was sent; empty when there is none. */
  address: string;
  onChange: (address: string) => void;
  /** While a file is on its way, the homework cannot be saved without it. */
  isSending: boolean;
  onSending: (isSending: boolean) => void;
}

/** A file that goes with the homework. */
export function AttachmentField({ address, onChange, isSending, onSending }: AttachmentFieldProps) {
  const { t } = useTranslation();
  const [failure, setFailure] = useState<string | null>(null);

  async function attach() {
    setFailure(null);
    onSending(true);
    try {
      const sent = await pickAndUploadAttachment();
      if (sent) onChange(sent);
    } catch (error) {
      setFailure((error as Error).message);
    } finally {
      onSending(false);
    }
  }

  return (
    <View style={{ marginBottom: 16 }}>
      <Text variant="label" style={{ marginBottom: 6 }}>
        {t('homework.attachment')}
      </Text>
      {address ? (
        <Attached onRemove={() => onChange('')} />
      ) : (
        <AttachButton isSending={isSending} onPress={() => void attach()} />
      )}
      <FileRefused reason={failure} />
    </View>
  );
}

function Attached({ onRemove }: { onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Icon name="attach" tone="positive" />
      <Text tone="positive" style={{ flex: 1 }}>
        {t('homework.attached')}
      </Text>
      <Tap
        onPress={onRemove}
        tint="sunken"
        accessibilityLabel={t('homework.detachFile')}
        style={{ justifyContent: 'center', paddingHorizontal: 8, borderRadius: RADIUS_PX.control }}
      >
        <Text variant="hintStrong" tone="negative">
          {t('homework.detach')}
        </Text>
      </Tap>
    </View>
  );
}

function AttachButton({ isSending, onPress }: { isSending: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  // Only a browser sends files: the phone says where it can be done, in the colour of what rests.
  const isPhoneApp = Platform.OS !== 'web';
  const label = isPhoneApp ? t('common.onWebsite') : t('homework.attachKinds');
  return (
    <Tap
      onPress={onPress}
      disabled={isSending || isPhoneApp}
      tint="sunken"
      accessibilityLabel={t('homework.attach')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        minHeight: TOUCH_TARGET_PX.mobile,
        paddingHorizontal: 12,
        borderRadius: RADIUS_PX.control,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: semantic.control,
        backgroundColor: isPhoneApp ? semantic.sunken : semantic.card,
      }}
    >
      {isPhoneApp ? null : <Icon name="attach" tone="muted" />}
      <Text variant="hintStrong" tone={isPhoneApp ? 'disabled' : 'muted'}>
        {isSending ? t('common.sending') : label}
      </Text>
    </Tap>
  );
}
