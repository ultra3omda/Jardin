import { expect, test, type Page } from '@playwright/test';

import fr from '../messages/fr/index';
import { openDemoAs, openPage } from './demo-account';

const { conversations } = fr;
const DIRECTOR = 'Hatem Bouzid';
const PARENT = 'Salma Ben Ali';
/** Where families read their messages. */
const PHONE = { width: 390, height: 844 };

async function write(page: Page, text: string): Promise<void> {
  await page.getByRole('textbox', { name: conversations.yourMessage }).fill(text);
  await page.getByRole('button', { name: conversations.send }).click();
}

const inConversation = (page: Page, text: string) =>
  page.getByRole('log', { name: conversations.title }).getByText(text);

/** The bars above a conversation leave room for the whole field: nobody scrolls the page to answer. */
async function expectWholeOnScreen(page: Page): Promise<void> {
  for (const part of [
    page.getByRole('link', { name: conversations.title, exact: true }).last(),
    page.getByRole('textbox', { name: conversations.yourMessage }),
    page.getByRole('button', { name: conversations.send }),
  ]) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }
}

test('A parent writes to the direction, which answers without reloading the page', async ({
  browser,
  page: director,
}) => {
  const stamp = Date.now().toString(36);
  // First: on an empty database, the account of the direction only exists once it was opened.
  await openDemoAs(director, 'management');
  const parent = await (await browser.newContext({ viewport: PHONE })).newPage();
  await openDemoAs(parent, 'parent');

  await openPage(parent, '/messages', conversations.title);
  await parent.getByRole('button', { name: conversations.new }).click();
  const dialog = parent.getByRole('dialog', { name: conversations.new });
  await dialog.getByRole('combobox', { name: conversations.recipient }).click();
  await dialog.getByRole('option', { name: DIRECTOR }).click();
  await dialog.getByRole('button', { name: conversations.write }).click();
  await write(parent, `Bonjour ${stamp}`);
  await expect(inConversation(parent, `Bonjour ${stamp}`)).toBeVisible();
  await expectWholeOnScreen(parent);

  await openPage(director, '/messages', conversations.title);
  await director.getByRole('main').getByRole('link', { name: PARENT }).first().click();
  await expect(inConversation(director, `Bonjour ${stamp}`)).toBeVisible();
  await expectWholeOnScreen(director);
  await write(director, `Merci ${stamp}`);

  await expect(inConversation(parent, `Merci ${stamp}`)).toBeVisible();
  // The phone is turned: there is less room for the messages, and the latest one is still there.
  await parent.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await expect(inConversation(parent, `Merci ${stamp}`)).toBeInViewport({ ratio: 1 });
  await parent.context().close();
});
