import { Stack } from 'expo-router';

import { colors, fonts } from '@klasso/ui-mobile';
import { ToolGate } from '@/components/manage/tool-gate';
import { useAuthStore } from '@/lib/auth/store';
import { manageScreens } from '@/lib/manage-tools';

/**
 * Lot 4 — Management hub (hidden from the tab bar; reached from the dashboard).
 * Each tool is a screen pushed onto this Stack, open to the roles it is made for.
 */
export default function ManageLayout() {
  const isDirection = useAuthStore((s) => s.user?.role) === 'SCHOOL_ADMIN';
  const school = useAuthStore((s) => s.tenant?.type);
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
      screenLayout={({ route, children }) => <ToolGate screen={route.name}>{children}</ToolGate>}
    >
      <Stack.Screen
        name="index"
        options={{ ...header, title: isDirection ? 'Gestion' : 'Mes outils' }}
      />
      {manageScreens(school ?? 'PRIMARY_SCHOOL').map(({ name, title }) => (
        <Stack.Screen key={name} name={name} options={{ ...header, title }} />
      ))}
    </Stack>
  );
}
