import { expect, test, type Page } from '@playwright/test';

import { schoolMenu } from '../lib/nav/school-menu';
import fr from '../messages/fr/index';
import { expectLoaded, openDemoAs } from './demo-account';

/** Whatever the menu offers to somebody opens: no page is missing, broken or refused to them. */
const MENUS = [
  ['management', 'SCHOOL_ADMIN'],
  ['teacher', 'TEACHER'],
  ['parent', 'PARENT'],
  ['staff', 'STAFF'],
] as const;

/** Some forty pages for the direction. */
const WHOLE_MENU_TIMEOUT_MS = 120_000;

/** What goes wrong behind the pages from now on: calls that fail, and errors of the scripts. */
function failuresOf(page: Page): string[] {
  const failures: string[] = [];
  page.on('response', (answer) => {
    const { pathname } = new URL(answer.url());
    if (answer.status() < 400) return;
    failures.push(`${answer.status()} ${answer.request().method()} ${pathname}`);
  });
  page.on('pageerror', ({ message }) => failures.push(message));
  return failures;
}

for (const [role, code] of MENUS) {
  test(`Every page in the menu of the ${role} opens`, async ({ page }) => {
    test.setTimeout(WHOLE_MENU_TIMEOUT_MS);
    await openDemoAs(page, role);
    const failures = failuresOf(page);
    const domains = page.getByRole('navigation', { name: fr.shell.domainList });

    for (const { name, items } of schoolMenu(code, 'PRIMARY_SCHOOL')) {
      const domain = fr.shell.domains[name];
      for (const [place, { href }] of items.entries()) {
        await domains.getByRole('button', { name: domain, exact: true }).click();
        await page.getByRole('navigation', { name: domain }).getByRole('link').nth(place).click();

        await expect(page).toHaveURL(new RegExp(`${href}$`));
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expectLoaded(page);
        expect(failures, `behind ${href}`).toEqual([]);
      }
    }
  });
}
