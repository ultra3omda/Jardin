import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { ICON_SIZE, Icon, Tap, semantic, textVariants } from '@klasso/ui-mobile';
import { useAuthStore } from '@/lib/auth/store';
import { beyondTheBar, getTabsForRole, hasTabFor } from '@/lib/tabs';

/** The pages of a section have no bar, unless `pageHeader` gives them one. */
export const SECTION_PAGES = {
  headerShown: false,
  contentStyle: { backgroundColor: semantic.page },
};

const { fontFamily, fontSize } = textVariants.section;

/**
 * The bar at the top of a page that came over another: its name, and the way back. It lies on the
 * paper, without a shadow. The screen of a tab has none: it writes its title itself (`ScreenHeader`).
 */
export function pageHeader(title: string) {
  return {
    title,
    headerShown: true,
    headerShadowVisible: false,
    headerTintColor: semantic.text,
    headerStyle: { backgroundColor: semantic.page },
    headerTitleStyle: { fontFamily, fontSize, color: semantic.text },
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

/** From the edge of the bar to the room of a finger around the arrow. */
const ARROW_MARGIN = 4;

export function WayBack() {
  const { t } = useTranslation();
  return (
    <Tap
      onPress={goBack}
      accessibilityLabel={t('common.back')}
      style={{ alignItems: 'center', justifyContent: 'center', marginStart: ARROW_MARGIN }}
    >
      <Icon name="back" size={ICON_SIZE.button} />
    </Tap>
  );
}

/** A section is called as its tab is, in the words of the school. */
export function useSectionTitle(section: string): string {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const school = useAuthStore((s) => s.tenant?.type);
  const theirs = role ? [...getTabsForRole(role), ...beyondTheBar(role, school)] : [];
  const tab = theirs.find(({ name }) => name === section);
  return tab ? t(tab.label) : '';
}

/**
 * The head of a screen that is a tab for some and not for others: without a bar for those whose
 * tab it is, under the bar that leads back for those who came from « Plus » or from a shortcut.
 */
export function useTabOrPageHeader(section: string, title: string) {
  const role = useAuthStore((s) => s.user?.role);
  return !role || hasTabFor(role, section) ? { title, headerShown: false } : pageHeader(title);
}
