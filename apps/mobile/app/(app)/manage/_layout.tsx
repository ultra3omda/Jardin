import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors, fonts } from '@klasso/ui-mobile';
import { MANAGE_PAGES } from '@/lib/manage-hub';

/**
 * The management hub and its pages, out of the tab bar: reached from the
 * dashboard. A page is called in its header as it is in the hub.
 */
export default function ManageLayout() {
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
      <Stack.Screen name="index" options={{ ...header, title: t('manage.title') }} />
      {MANAGE_PAGES.map((page) => (
        <Stack.Screen
          key={page}
          name={page}
          options={{ ...header, title: t(`manage.entries.${page}.title`) }}
        />
      ))}
    </Stack>
  );
}
