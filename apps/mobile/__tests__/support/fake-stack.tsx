import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Text } from 'react-native';

interface Screen {
  name: string;
  options: { title: string };
}

interface StackProps {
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
function FakeStack({ children, screenLayout }: StackProps) {
  const screens = Children.toArray(children)
    .filter((child): child is ReactElement<Screen> => isValidElement<Screen>(child))
    .map(({ props }) => props);
  const screen = screens.find(({ name }) => name === opened);
  if (!screen) throw new Error(`No screen "${opened}"`);
  return (
    <>
      <Text accessibilityRole="header">{screen.options.title}</Text>
      {screenLayout({ route: { name: opened }, children: <Text>Son contenu</Text> })}
    </>
  );
}

export const Stack = Object.assign(FakeStack, { Screen: (_: Screen) => null });
