import { StackActions, type NavigationState, type PartialState } from '@react-navigation/native';
import type { useNavigationContainerRef } from 'expo-router';

/** The navigation of the whole app: a page only sees a part of what was opened by its address. */
type Navigation = ReturnType<typeof useNavigationContainerRef>;
type Opened = NavigationState | PartialState<NavigationState>;

/** The page of a section that its other pages belong to. */
export const LIST = 'index';

const shownIn = ({ routes, index = 0 }: Opened) => routes[index];

/** What is open in a section, whether it is displayed or not. */
function openedIn(section: string, around: Opened | undefined): Opened | undefined {
  for (const { name, state } of around?.routes ?? []) {
    const opened = name === section ? state : openedIn(section, state);
    if (opened) return opened;
  }
  return undefined;
}

function isShown(section: string, around: Opened | undefined): boolean {
  const shown = around && shownIn(around);
  return shown?.name === section || (!!shown?.state && isShown(section, shown.state));
}

export const isDisplayed = (navigation: Navigation, section: string): boolean =>
  isShown(section, navigation.getRootState());

/**
 * Closes what was left open over the list of a section, down to the screen about to be opened if
 * it is among them: "back" leads to the list, and not from one tool to another. It goes page by
 * page: one where something is not saved holds itself back (`LeaveQuestion`), and what is under it
 * stays with it.
 */
export function closeLeftPages(navigation: Navigation, section: string, screen: string): void {
  const opened = openedIn(section, navigation.getRootState());
  if (!opened?.index || shownIn(opened)?.name.replace(/\/index$/, '') === screen) return;

  navigation.dispatch({ ...StackActions.pop(), target: opened.key });

  const isHeldBack = openedIn(section, navigation.getRootState())?.index === opened.index;
  if (!isHeldBack) closeLeftPages(navigation, section, screen);
}
