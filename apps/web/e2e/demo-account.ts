import { expect, type Page } from '@playwright/test';

import fr from '../messages/fr/index';

type DemoRole = keyof typeof fr.demo.roles;

const FIRST_PAGE_TIMEOUT_MS = 15_000;

/**
 * Opens the demo primary school, which asks for no password, and waits for its first page.
 * On a database that nobody filled, the API opens the school and its accounts by itself.
 */
export async function openDemoAs(page: Page, role: DemoRole): Promise<void> {
  await page.goto('/login');
  await page
    .getByRole('region', { name: fr.demo.title })
    .getByRole('button', { name: fr.demo.roles[role], exact: true })
    .click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: FIRST_PAGE_TIMEOUT_MS });
}

/** Opens a page of the school, and waits until it shows what it is about rather than a failure. */
export async function openPage(page: Page, path: string, title: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible({
    timeout: FIRST_PAGE_TIMEOUT_MS,
  });
  await expectLoaded(page);
}

/** Nothing is still on its way, and nothing offers to be asked for again. */
export async function expectLoaded(page: Page): Promise<void> {
  await expect(page.getByRole('main').locator('[aria-busy="true"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: fr.common.retry })).toHaveCount(0);
}
