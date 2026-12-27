import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

/** What presses: `userEvent` itself, or the session of a test. */
interface Presser {
  click: (element: Element) => Promise<unknown>;
  keyboard: (keys: string) => Promise<unknown>;
}
type Scope = Pick<ReturnType<typeof within>, 'queryAllByRole'>;

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The buttons that open the menu of a line: « Actions : Lecture ». */
const menuButtons = (scope: Scope, about: string) =>
  scope
    .queryAllByRole('button', { name: new RegExp(`^Actions : ${escaped(about)}`) })
    .filter((button: HTMLElement) => button.getAttribute('aria-haspopup') === 'menu');

/**
 * Opens the menu of a line and gives the choice that has these words back, to be pressed: « Modifier »
 * for « Lecture ». Without a name, the first line of the page or of `scope`.
 */
export async function inMenu(
  user: Presser,
  choice: string | RegExp,
  about = '',
  scope: Scope = screen,
): Promise<HTMLElement> {
  await waitFor(() => {
    if (menuButtons(scope, about).length === 0) throw new Error(`No menu for « ${about} ».`);
  });
  await user.click(menuButtons(scope, about)[0]!);
  return screen.getByRole('menuitem', { name: choice });
}

/**
 * What a person presses for « Modifier : Lecture »: the choice in the menu of this line, or the
 * button that has this name when it stands alone.
 */
export async function named(user: Presser, name: string | RegExp): Promise<HTMLElement> {
  const [choice = name, about] = typeof name === 'string' ? name.split(' : ') : [name, ''];
  if (about === undefined) return screen.findByRole('button', { name });
  const alone = () => screen.queryByRole('button', { name });
  await waitFor(() => {
    if (!alone() && menuButtons(screen, about).length === 0)
      throw new Error(`Nothing for ${name}.`);
  });
  return alone() ?? inMenu(user, choice, about);
}

/** The words of the menu of a line, which is closed again. */
export async function choicesOf(user: Presser, about: string): Promise<string[]> {
  await user.click(menuButtons(screen, about)[0]!);
  const words = screen.getAllByRole('menuitem').map(({ textContent }) => textContent ?? '');
  await user.keyboard('{Escape}');
  return words;
}

/** The same by places, for a page read in any language: the last of the menu is `-1`. */
export async function chooseByPlace(
  user: Presser,
  item: number,
  { menu = 0, inside = document.body }: { menu?: number; inside?: HTMLElement } = {},
): Promise<void> {
  const open = await waitFor(() => {
    const button = inside.querySelectorAll<HTMLElement>('[aria-haspopup="menu"]')[menu];
    if (!button) throw new Error(`There is no menu number ${menu}.`);
    return button;
  });
  await user.click(open);
  await user.click(screen.getAllByRole('menuitem').at(item)!);
}
