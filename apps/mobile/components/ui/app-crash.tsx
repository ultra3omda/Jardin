import type { ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ErrorState, colors } from '@klasso/ui-mobile';
import { reportCrash } from '@/lib/crash-report';
import { hideLaunchScreen } from '@/lib/launch-screen';

/**
 * Shown in the place of the whole app when its frame breaks: neither the fonts, nor the colours of
 * the school, nor the margins of the phone can be counted on here.
 */
export function AppCrash({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  useEffect(() => reportCrash(error), [error]);
  // The app may break before it has anything to show.
  useEffect(hideLaunchScreen, []);

  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.paper[50] }}>
      <ErrorState
        message={t('common.brokenApp')}
        retryLabel={t('common.retry')}
        onRetry={() => void retry()}
      />
    </View>
  );
}
