import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SECTION_PAGES, pageHeader } from '@/components/ui/page-header';

/**
 * Espace parent (hors barre d'onglets) : emploi du temps + paiements,
 * atteints depuis les actions rapides du tableau de bord parent.
 */
export default function ParentLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={SECTION_PAGES}>
      <Stack.Screen name="schedule" options={pageHeader(t('schedule.title'))} />
      <Stack.Screen name="payments" options={pageHeader(t('payments.title'))} />
      <Stack.Screen name="homework" options={pageHeader(t('homework.title'))} />
      <Stack.Screen name="observations" options={pageHeader(t('observations.title'))} />
      <Stack.Screen name="canteen" options={pageHeader(t('canteen.title'))} />
      <Stack.Screen name="activities" options={pageHeader(t('activities.title'))} />
      <Stack.Screen name="appointments" options={pageHeader(t('appointments.title'))} />
      <Stack.Screen name="calendar" options={pageHeader(t('calendar.title'))} />
      <Stack.Screen name="attendance" options={pageHeader(t('rollCall.family.title'))} />
      <Stack.Screen name="discipline" options={pageHeader(t('discipline.title'))} />
      <Stack.Screen name="health" options={pageHeader(t('health.title'))} />
    </Stack>
  );
}
