import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors, fonts } from '@klasso/ui-mobile';

/** A school opened by its address (reload, link) has the list behind it. */
export const unstable_settings = { initialRouteName: 'index' };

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
      {/* Shown on an iPhone, next to the arrow that leads back to the list. */}
      <Stack.Screen name="index" options={{ title: t('sales.title') }} />
      <Stack.Screen name="new" options={{ ...header, title: t('sales.new') }} />
      <Stack.Screen name="[id]" options={{ ...header, title: t('sales.one.title') }} />
    </Stack>
  );
}
