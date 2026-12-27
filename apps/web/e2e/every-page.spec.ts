import { expect, test, type Locator, type Page } from '@playwright/test';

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

/**
 * These have a title of their own: the home page greets its reader, and two pages of the parents
 * speak of their children.
 */
const HOME = ['dashboard', 'myChildren'];
const TITLED_OTHERWISE = [...HOME, 'notes'];
const PARENTS_TITLE_OTHERWISE = [...TITLED_OTHERWISE, 'absences'];

/** Some forty pages for the direction. */
const WHOLE_MENU_TIMEOUT_MS = 120_000;

/** The title of a page stands above its tabs, and says the words of the menu. */
const named = (page: Page, name: string): Locator =>
  page.getByRole('heading', { level: 1, name, exact: true });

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
    const title = page.getByRole('heading', { level: 1 });
    const titledOtherwise = role === 'parent' ? PARENTS_TITLE_OTHERWISE : TITLED_OTHERWISE;

    for (const { name, items } of schoolMenu(code, 'PRIMARY_SCHOOL')) {
      const domain = fr.shell.domains[name];
      const entries = items.filter(({ under }) => !under);
      for (const { name: entry, href, under } of items) {
        // Not in the menu: a tab of the page before it, whose title it keeps.
        if (under) {
          await page.getByRole('main').locator(`a[href$="${href}"]`).first().click();
          await expect(page).toHaveURL(new RegExp(`${href}$`));
          await expect(title).toBeVisible();
          await expectLoaded(page);
          expect(failures, `behind ${href}`).toEqual([]);
          continue;
        }
        // A domain of one page is itself the way to that page.
        const isAlone = entries.length === 1;
        const place = entries.findIndex((one) => one.href === href);
        // Pressed again, the domain that is open would close.
        const closed = domains.getByRole('button', { name: domain, exact: true, expanded: false });
        if (!isAlone && (await closed.count())) await closed.click();
        const link = isAlone
          ? domains.locator(`a[href$="${href}"]`)
          : page.getByRole('navigation', { name: domain }).getByRole('link').nth(place);
        const [label = ''] = (await link.innerText()).split('\n');
        await link.click();

        await expect(page).toHaveURL(new RegExp(`${href}$`));
        await expect(title).toBeVisible();
        if (!titledOtherwise.includes(entry)) await expect(named(page, label)).toBeVisible();
        await expectLoaded(page);
        expect(failures, `behind ${href}`).toEqual([]);
      }
    }
  });
}
