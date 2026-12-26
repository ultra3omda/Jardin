import { RADIUS_PX } from '@ecole-saas/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Platform, View } from 'react-native';

import { Button, Text, semantic } from '@klasso/ui-mobile';
import { pickAndUploadJournalPhoto } from '@/lib/api/journal';
import { FileRefused } from './file-refused';

interface PhotoFieldProps {
  /** Where the photo is, empty when the day has none. */
  address: string;
  onChange: (address: string) => void;
  isSending: boolean;
  onSending: (isSending: boolean) => void;
}

const PHOTO_SHAPE = 4 / 3;

/** The photo that the day has, and the way to take it away. */
function Chosen({ address, onRemove }: { address: string; onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      <Image
        source={{ uri: address }}
        style={{
          width: '100%',
          aspectRatio: PHOTO_SHAPE,
          borderRadius: RADIUS_PX.control,
          backgroundColor: semantic.sunken,
        }}
        resizeMode="cover"
      />
      <Button label={t('journal.removePhoto')} variant="ghost" onPress={onRemove} />
    </>
  );
}

/** The photo of the day: sent from a browser, which a phone app cannot do yet. */
export function PhotoField({ address, onChange, isSending, onSending }: PhotoFieldProps) {
  const { t } = useTranslation();
  const [failure, setFailure] = useState<string | null>(null);
  const isPhoneApp = Platform.OS !== 'web';

  async function attach() {
    setFailure(null);
    onSending(true);
    try {
      const sent = await pickAndUploadJournalPhoto();
      if (sent) onChange(sent);
    } catch (error) {
      setFailure((error as Error).message);
    } finally {
      onSending(false);
    }
  }

  return (
    <View style={{ marginBottom: 16, gap: 8 }}>
      <Text variant="label">{t('journal.photo')}</Text>
      {address ? (
        <Chosen address={address} onRemove={() => onChange('')} />
      ) : (
        <>
          <Button
            label={t('journal.choosePhoto')}
            accessibilityLabel={t('journal.addPhoto')}
            variant="secondary"
            loading={isSending}
            disabled={isPhoneApp}
            onPress={() => void attach()}
          />
          {isPhoneApp ? (
            <Text variant="hint" tone="muted">
              {t('common.onWebsite')}
            </Text>
          ) : null}
        </>
      )}
      <FileRefused reason={failure} />
    </View>
  );
}
