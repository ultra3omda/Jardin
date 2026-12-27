import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { chooseByPlace } from './row-menu';

/**
 * Finds its way through a page by roles and places, never by a text: the same steps then
 * open the same windows in every language.
 */
type Scope = ReturnType<typeof within>;

/** Presses a button, counted from the top of the page. */
export async function press(user: UserEvent, place: number): Promise<void> {
  const button = (await screen.findAllByRole('button'))[place];
  if (!button) throw new Error(`The page has no button number ${place}.`);
  await user.click(button);
}

/** The same, for a button that opens a window: gives it back. */
export async function openWindow(user: UserEvent, place: number): Promise<Scope> {
  await press(user, place);
  return within(await screen.findByRole('dialog'));
}

/** The same, from the menu of a line, both counted from the top: the last choice is `-1`. */
export async function openFromMenu(user: UserEvent, item: number, menu = 0): Promise<Scope> {
  await chooseByPlace(user, item, { menu });
  return within(await screen.findByRole('dialog'));
}

/** Sends the form of a window as it is, and waits for what is refused. */
export async function sendAsItIs(user: UserEvent, dialog: Scope): Promise<void> {
  const send = dialog.getAllByRole('button').at(-1);
  if (send) await user.click(send);
  await dialog.findAllByRole('alert');
}
