import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors, fonts } from '@klasso/ui-mobile';

/**
 * Stack for the Classes section: the list (index) is the tab target; the
 * roll-call (attendance/[id]) pushes on top. Keeps a single "Classes" tab.
 */
export default function ClassesLayout() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper[50] },
        headerTitleStyle: { fontFamily: fonts.displayBold, color: colors.ink[900] },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen
        name="schedule"
        options={{
          headerShown: true,
          title: t('schedule.mine'),
          headerTintColor: colors.ink[900],
          headerStyle: { backgroundColor: colors.surface },
        }}
      />
      <Stack.Screen
        name="attendance/[id]"
        options={{
          headerShown: true,
          title: t('rollCall.title'),
          headerTintColor: colors.ink[900],
          headerStyle: { backgroundColor: colors.surface },
        }}
      />
    </Stack>
  );
}
