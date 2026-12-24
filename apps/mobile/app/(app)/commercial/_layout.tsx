import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors, fonts } from '@klasso/ui-mobile';

/**
 * The pages of a sales agent: the list of the schools (index) is what the tab opens, a new
 * school (new) and one of them ([id]) come over it. One tab, not one per page.
 */
export default function CommercialLayout() {
  const { t } = useTranslation();
  const header = {
    headerShown: true as const,
    headerTintColor: colors.ink[900],
    headerStyle: { backgroundColor: colors.surface },
    headerTitleStyle: { fontFamily: fonts.displayBold, color: colors.ink[900] },
  };
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper[50] },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="new" options={{ ...header, title: t('sales.new') }} />
      <Stack.Screen name="[id]" options={{ ...header, title: t('sales.one.title') }} />
    </Stack>
  );
}
