import { expect, test, type Page } from '@playwright/test';

import fr from '../messages/fr/index';
import { openDemoAs } from './demo-account';

const NAME = 'Yasmine';
const PHONE = { width: 390, height: 844 };
const HELD_BACK_MS = 2_000;

/** What somebody typed is only lost once they said so, whichever way they leave. */
test.beforeEach(({ page }) => openDemoAs(page, 'management'));

const firstName = (page: Page) => page.getByLabel(fr.fields.firstName, { exact: true }).first();
const question = (page: Page) => page.getByRole('dialog', { name: fr.common.leaveQuestion });

async function typeANewPupil(page: Page): Promise<void> {
  await page.goto('/students');
  // From one page of the site to the next: the browser itself only asks when a tab is closed.
  await page.getByRole('link', { name: 'Nouvel élève' }).first().click();
  await firstName(page).pressSequentially(NAME);
}

/** The button of the browser. When the page holds it back, there is no other page to wait for. */
async function pressBack(page: Page): Promise<void> {
  await page.goBack({ timeout: HELD_BACK_MS }).catch(() => null);
}

async function staysOnThePage(page: Page): Promise<void> {
  await expect(question(page)).toBeVisible();
  await question(page).getByRole('button', { name: fr.common.stay }).click();
  await expect(question(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/students\/new$/);
  await expect(firstName(page)).toHaveValue(NAME);
}

test('A page with something typed asks before the menu leaves it', async ({ page }) => {
  await typeANewPupil(page);
  const link = page.getByRole('navigation').getByRole('link', { name: 'Classes', exact: true });

  await link.click();
  await staysOnThePage(page);

  await link.click();
  await question(page).getByRole('button', { name: fr.common.leaveWithoutSaving }).click();
  await expect(page).toHaveURL(/\/classes$/);
});

test('It asks before the menu of a phone leaves it', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await typeANewPupil(page);

  await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Classes', exact: true }).click();

  await staysOnThePage(page);
});

test('It asks before the back button leaves it', async ({ page }) => {
  await typeANewPupil(page);

  await pressBack(page);
  await staysOnThePage(page);

  await pressBack(page);
  await question(page).getByRole('button', { name: fr.common.leaveWithoutSaving }).click();
  await expect(page).toHaveURL(/\/students$/);
});

test('A window with something typed is not closed by a slip', async ({ page }) => {
  await page.goto('/classes');
  await page.getByRole('button', { name: 'Nouvelle classe' }).first().click();
  const window = page.getByRole('dialog', { name: 'Nouvelle classe' });
  await page.keyboard.press('Escape');
  await expect(window).toHaveCount(0);

  await page.getByRole('button', { name: 'Nouvelle classe' }).first().click();
  const name = window.getByLabel(fr.fields.name, { exact: true });
  await name.pressSequentially('CE2 Jasmin');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.mouse.click(5, 5);
  await expect(name).toHaveValue('CE2 Jasmin');

  await window.getByRole('button', { name: fr.common.cancel }).click();
  await expect(window).toHaveCount(0);
});
