import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors, fonts } from '@klasso/ui-mobile';

/**
 * Stack for the Pedagogy section: the role dashboard (index) is the tab target;
 * evaluation management screens push on top. Keeps a single "Pédagogie" tab.
 */
export default function PedagogyLayout() {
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
      <Stack.Screen
        name="evaluations/index"
        options={{ ...header, title: t('evaluations.title') }}
      />
      <Stack.Screen name="evaluations/new" options={{ ...header, title: t('evaluations.new') }} />
      <Stack.Screen name="evaluations/[id]" options={{ ...header, title: t('marks.entry') }} />
      <Stack.Screen name="homework/index" options={{ ...header, title: t('homework.title') }} />
      <Stack.Screen name="homework/new" options={{ ...header, title: t('homework.new') }} />
      <Stack.Screen name="homework/[id]" options={{ ...header, title: t('homework.follow') }} />
    </Stack>
  );
}
