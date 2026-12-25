import { router, useNavigationContainerRef, type Href } from 'expo-router';

import { LIST, closeLeftPages } from './left-pages';

/** Sections whose first screen is the list that their other screens belong to. */
const SECTIONS_WITH_A_LIST = ['manage', 'classes', 'pedagogy', 'students'];
export const ANNOUNCEMENTS_SCREEN = '/(app)/messages/announcements';

/** The section in an address, then the screen of this section unless it is its list. */
const PLACE = /^\/\(app\)\/(\w+)(?:\/([^?]+))?/;

/** Opens a screen from the first one, over the list of its section: "back" leads there. */
export function useOpenScreen(): (route: string) => void {
  const navigation = useNavigationContainerRef();

  return (route) => {
    const [, section = '', screen = LIST] = PLACE.exec(route) ?? [];
    const hasAList = SECTIONS_WITH_A_LIST.includes(section);
    if (hasAList) closeLeftPages(navigation, section, screen);
    const withAnchor = route === ANNOUNCEMENTS_SCREEN || (hasAList && screen !== LIST);
    router.push(route as Href, { withAnchor });
  };
}
