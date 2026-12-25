import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, colors } from '@klasso/ui-mobile';

/** In the place of a screen that is not for the reader: says whose it is. */
export function ClosedScreen({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <EmptyState icon="lock-closed-outline" title={t('shell.closed.title')} description={text} />
    </View>
  );
}
