import { router, type Href } from 'expo-router';

/** Folders whose first screen is the list that their other screens belong to. */
const FOLDERS_WITH_A_LIST = ['/(app)/manage/', '/(app)/classes/', '/(app)/pedagogy/'];
export const ANNOUNCEMENTS_SCREEN = '/(app)/messages/announcements';

/**
 * Opens a screen from another section of the app. The list of its folder stands behind it, so that
 * "back" leads there instead of leaving the section.
 */
export function openScreen(route: string): void {
  const withAnchor =
    route === ANNOUNCEMENTS_SCREEN ||
    FOLDERS_WITH_A_LIST.some((folder) => route.startsWith(folder));
  router.push(route as Href, { withAnchor });
}
