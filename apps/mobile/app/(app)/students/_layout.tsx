import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors, fonts } from '@klasso/ui-mobile';

/**
 * Stack for the Students section: the list (index) is the tab target, the
 * detail ([id]) pushes on top. Keeping them under one Stack means the parent
 * tab bar shows a single "Élèves" entry instead of one tab per file.
 */
export default function StudentsLayout() {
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
      <Stack.Screen name="[id]" options={{ ...header, title: t('students.file') }} />
      <Stack.Screen name="new" options={{ ...header, title: t('students.new') }} />
      <Stack.Screen name="edit/[id]" options={{ ...header, title: t('students.edit') }} />
    </Stack>
  );
}
