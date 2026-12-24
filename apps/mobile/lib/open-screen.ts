import { useNavigation } from '@react-navigation/native';
import { router, type Href } from 'expo-router';

/** Sections whose first screen is the list that their other screens belong to. */
const SECTIONS_WITH_A_LIST = ['manage', 'classes', 'pedagogy'];
const LIST = 'index';
export const ANNOUNCEMENTS_SCREEN = '/(app)/messages/announcements';

/** The section in an address, then the screen of this section unless it is its list. */
const PLACE = /^\/\(app\)\/(\w+)(?:\/([^?]+))?/;

/**
 * Opens a screen from the first one, over the list of its section: "back" leads there, and not to
 * another screen that was left open in it. One where something is not saved stays: it holds itself
 * back (`LeaveQuestion`), and "back" leads to it.
 */
export function useOpenScreen(): (route: string) => void {
  const navigation = useNavigation();

  return (route) => {
    const [, section = '', screen = LIST] = PLACE.exec(route) ?? [];
    const hasAList = SECTIONS_WITH_A_LIST.includes(section);
    if (hasAList) {
      const opened = navigation.getState()?.routes.find(({ name }) => name === section)?.state;
      const displayed = opened?.routes[opened.index ?? 0]?.name.replace(/\/index$/, '');
      if (opened?.index && displayed !== screen) {
        navigation.dispatch({ type: 'POP_TO_TOP', target: opened.key });
      }
    }
    const withAnchor = route === ANNOUNCEMENTS_SCREEN || (hasAList && screen !== LIST);
    router.push(route as Href, { withAnchor });
  };
}
