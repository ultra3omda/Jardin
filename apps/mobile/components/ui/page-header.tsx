import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable } from 'react-native';

import { colors, fonts } from '@klasso/ui-mobile';
import { useAuthStore } from '@/lib/auth/store';
import { getTabsForRole } from '@/lib/tabs';
import { Chevron } from './chevron';

/** The pages of a section have no bar, unless `pageHeader` gives them one. */
export const SECTION_PAGES = {
  headerShown: false,
  contentStyle: { backgroundColor: colors.paper[50] },
};

/** The bar at the top of a page: its name, and the way back to the page before it. */
export function pageHeader(title: string) {
  return {
    title,
    headerShown: true,
    headerTintColor: colors.ink[900],
    headerStyle: { backgroundColor: colors.surface },
    headerTitleStyle: { fontFamily: fonts.displayBold, color: colors.ink[900] },
    // The system draws the one of a phone. In a browser, the navigation names its own in English.
    headerLeft:
      Platform.OS === 'web'
        ? ({ canGoBack }: { canGoBack?: boolean }) => (canGoBack ? <WayBack /> : null)
        : undefined,
  };
}

function WayBack() {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      style={{ marginStart: 6, padding: 10 }}
    >
      <Chevron towards="previous" size={24} color={colors.ink[900]} />
    </Pressable>
  );
}

/** A section is called as its tab is, in the words of the school. */
export function useSectionTitle(section: string): string {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const school = useAuthStore((s) => s.tenant?.type);
  const tab = role && getTabsForRole(role, school).find(({ name }) => name === section);
  return tab ? t(tab.label) : '';
}
