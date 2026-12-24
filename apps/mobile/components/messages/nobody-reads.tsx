import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { Button, colors } from '@klasso/ui-mobile';

/** In place of the composer, when the other person has left the school. */
export function NobodyReads({ name }: { name: string }) {
  const { t } = useTranslation();
  return (
    <View
      style={{
        gap: 12,
        padding: 16,
        paddingBottom: Platform.OS === 'ios' ? 28 : 16,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.line,
      }}
    >
      <Text style={{ fontSize: 14, lineHeight: 20, color: colors.ink[700] }}>
        {t('conversations.nobodyReads', { name })}
      </Text>
      <Button
        label={t('conversations.writeToSomebodyElse')}
        variant="secondary"
        onPress={() => router.push('/(app)/messages/new')}
      />
    </View>
  );
}
