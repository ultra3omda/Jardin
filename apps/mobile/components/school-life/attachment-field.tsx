import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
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
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink[700], marginBottom: 6 }}>
        {t('homework.attachment')}
      </Text>
      {address ? (
        <Attached onRemove={() => onChange('')} />
      ) : (
        <AttachButton isSending={isSending} onPress={() => void attach()} />
      )}
      {failure ? (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 13, color: colors.danger, marginTop: 6 }}
        >
          {failure}
        </Text>
      ) : null}
    </View>
  );
}

function Attached({ onRemove }: { onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ flex: 1, fontSize: 13, color: colors.success }}>
        📎 {t('homework.attached')}
      </Text>
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={t('homework.detachFile')}
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <Text style={{ color: colors.danger, fontWeight: '600', fontSize: 13 }}>
          {t('homework.detach')}
        </Text>
      </Pressable>
    </View>
  );
}

function AttachButton({ isSending, onPress }: { isSending: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const isPhoneApp = Platform.OS !== 'web';
  const label = isPhoneApp ? t('common.onWebsite') : `+ ${t('homework.attachKinds')}`;
  return (
    <Pressable
      onPress={onPress}
      disabled={isSending || isPhoneApp}
      accessibilityRole="button"
      accessibilityLabel={t('homework.attach')}
      style={{
        minHeight: 44,
        justifyContent: 'center',
        borderRadius: radius.md,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.outline,
        alignItems: 'center',
        opacity: isPhoneApp ? 0.5 : 1,
      }}
    >
      <Text style={{ fontSize: 13, color: colors.ink[500], fontWeight: '600' }}>
        {isSending ? t('common.sending') : label}
      </Text>
    </Pressable>
  );
}
