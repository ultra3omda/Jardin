import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, colors } from '@klasso/ui-mobile';

/** Above what one pupil owes: whose it is, unless it is nothing, and the way to everybody's. */
export function UnpaidOfOnePupil({ name }: { name?: string }) {
  const { t } = useTranslation();
  const showAll = t('unpaid.onePupil.showAll');
  return (
    <View style={{ gap: 12, marginBottom: 12 }}>
      {name ? (
        <Text style={{ fontSize: 14, color: colors.ink[700] }}>
          {t('unpaid.onePupil.owes', { name })}
        </Text>
      ) : null}
      <Button
        label={showAll}
        accessibilityLabel={showAll}
        variant="secondary"
        onPress={() => router.setParams({ student: undefined })}
      />
    </View>
  );
}
