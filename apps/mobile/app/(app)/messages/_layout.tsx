import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors, fonts } from '@klasso/ui-mobile';

/** A conversation opened by its address (reload, notification) has the list behind it. */
export const unstable_settings = { initialRouteName: 'index' };

/** Stack for Messaging: conversation list (index) + thread ([id]) + announcements. */
export default function MessagesLayout() {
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
      <Stack.Screen name="[id]" options={{ ...header, title: t('conversations.untitled') }} />
      <Stack.Screen name="new" options={{ ...header, title: t('conversations.new') }} />
      <Stack.Screen name="announcements" options={{ ...header, title: t('announcements.title') }} />
    </Stack>
  );
}
