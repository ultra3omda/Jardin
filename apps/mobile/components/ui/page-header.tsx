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

/** The bar at the top of a page: its name, and the way back. */
export function pageHeader(title: string) {
  return {
    title,
    headerShown: true,
    headerTintColor: colors.ink[900],
    headerStyle: { backgroundColor: colors.surface },
    headerTitleStyle: { fontFamily: fonts.displayBold, color: colors.ink[900] },
    // Between the pages of a section, the system draws the one of a phone. It draws none on the
    // first page, which another section led to, and a browser names its own in English.
    headerLeft: ({ canGoBack }: { canGoBack?: boolean }) =>
      canGoBack && Platform.OS !== 'web' ? null : <WayBack />,
  };
}

/** Nothing is behind a page opened by its address: it leads to the first screen. */
function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(app)/dashboard');
}

const ARROW_MARGIN = 6;
const ARROW_PADDING = 10;
/** From the edge of `WayBack` to its arrow: around it, there is room for a finger. */
export const WAY_BACK_INSET = ARROW_MARGIN + ARROW_PADDING;

export function WayBack() {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      style={{ marginStart: ARROW_MARGIN, padding: ARROW_PADDING }}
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
