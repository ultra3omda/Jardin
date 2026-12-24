import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Image, Platform, Text, View } from 'react-native';

import { Button, colors, radius } from '@klasso/ui-mobile';
import { NotDone } from '@/components/ui/not-done';
import { pickAndUploadLogo } from '@/lib/api/branding';

const LOGO_SIDE = 72;

const NOTE = { fontSize: 13, lineHeight: 19, color: colors.ink[700] };

interface SchoolLogoProps {
  url: string | null;
  /** It is not the one that the school shows yet. */
  isWaiting: boolean;
  /** The address of the logo that was just sent, or `null` once it is taken off. */
  onChange: (url: string | null) => void;
}

/** The logo of the school. A phone cannot open a file yet: it is changed from a browser. */
export function SchoolLogo({ url, isWaiting, onChange }: SchoolLogoProps) {
  const { t } = useTranslation();
  const sending = useMutation({
    mutationFn: pickAndUploadLogo,
    onSuccess: (sent) => {
      if (sent) onChange(sent);
    },
  });
  return (
    <View style={{ gap: 12 }}>
      {url ? (
        <Image
          source={{ uri: url }}
          resizeMode="contain"
          accessibilityLabel={t('settings.yourLogo')}
          style={{
            width: LOGO_SIDE,
            height: LOGO_SIDE,
            borderRadius: radius.md,
            backgroundColor: colors.paper[100],
          }}
        />
      ) : (
        <Text style={NOTE}>{t('settings.noLogo')}</Text>
      )}
      {Platform.OS === 'web' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <Button
            label={t(url ? 'settings.changeLogo' : 'settings.addLogo')}
            variant="secondary"
            onPress={() => sending.mutate()}
            loading={sending.isPending}
          />
          {url ? (
            <Button
              label={t('settings.removeLogo')}
              variant="secondary"
              onPress={() => onChange(null)}
              disabled={sending.isPending}
            />
          ) : null}
        </View>
      ) : (
        <Text style={NOTE}>{t('settings.onSite')}</Text>
      )}
      <NotDone what={t('settings.logoNotSent')} error={sending.error} />
      {isWaiting ? (
        <Text accessibilityLiveRegion="polite" style={NOTE}>
          {t(url ? 'settings.logoSent' : 'settings.logoLeaving')}
        </Text>
      ) : null}
    </View>
  );
}
