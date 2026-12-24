import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors, fonts } from '@klasso/ui-mobile';

/**
 * Espace parent (hors barre d'onglets) : emploi du temps + paiements,
 * atteints depuis les actions rapides du tableau de bord parent.
 */
export default function ParentLayout() {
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
      <Stack.Screen name="schedule" options={{ ...header, title: t('schedule.title') }} />
      <Stack.Screen name="payments" options={{ ...header, title: t('payments.title') }} />
      <Stack.Screen name="homework" options={{ ...header, title: t('homework.title') }} />
      <Stack.Screen name="observations" options={{ ...header, title: t('observations.title') }} />
      <Stack.Screen name="canteen" options={{ ...header, title: t('canteen.title') }} />
      <Stack.Screen name="activities" options={{ ...header, title: t('activities.title') }} />
      <Stack.Screen name="appointments" options={{ ...header, title: t('appointments.title') }} />
      <Stack.Screen name="calendar" options={{ ...header, title: t('calendar.title') }} />
      <Stack.Screen name="attendance" options={{ ...header, title: t('rollCall.family.title') }} />
      <Stack.Screen name="discipline" options={{ ...header, title: t('discipline.title') }} />
      <Stack.Screen name="health" options={{ ...header, title: t('health.title') }} />
    </Stack>
  );
}
