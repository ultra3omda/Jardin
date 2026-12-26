import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, EmptyState, colors } from '@klasso/ui-mobile';
import { SPOTS } from '@/lib/illustrations';

/** An address that leads to no screen: an old link, or one that was mistyped. */
export default function NotFoundScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        padding: 24,
        backgroundColor: colors.paper[50],
      }}
    >
      <EmptyState
        picture={SPOTS['page-introuvable']}
        title={t('shell.lostTitle')}
        description={t('shell.lostText')}
      />
      {/* The start page sends each person where they belong: home, or the login. */}
      <Button label={t('shell.lostHome')} onPress={() => router.replace('/')} />
    </View>
  );
}
