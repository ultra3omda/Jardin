import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Text } from 'react-native';

interface Screen {
  name: string;
  options?: { title?: string };
}

interface NavigatorProps {
  children: ReactNode;
  screenLayout: (screen: { route: { name: string }; children: ReactElement }) => ReactElement;
}

let opened = 'index';

/** The screen that the navigator shows, as after a link to it. */
export function follow(name: string): void {
  opened = name;
}

/**
 * The navigator of a folder of screens, reduced to its part here: the title of the screen that is
 * open, then the screen inside the layout that wraps them all.
 */
function FakeNavigator({ children, screenLayout }: NavigatorProps) {
  const screens = Children.toArray(children)
    .filter((child): child is ReactElement<Screen> => isValidElement<Screen>(child))
    .map(({ props }) => props);
  const screen = screens.find(({ name }) => name === opened);
  if (!screen) throw new Error(`No screen "${opened}"`);
  const title = screen.options?.title;
  return (
    <>
      {title ? <Text accessibilityRole="header">{title}</Text> : null}
      {screenLayout({ route: { name: opened }, children: <Text>Son contenu</Text> })}
    </>
  );
}

export const Stack = Object.assign(FakeNavigator, { Screen: (_: Screen) => null });
export const Tabs = Stack;
