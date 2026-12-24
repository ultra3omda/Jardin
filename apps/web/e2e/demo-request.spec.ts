import { test, expect } from '@playwright/test';

import ar from '../messages/ar/index';
import en from '../messages/en/index';
import es from '../messages/es/index';
import fr from '../messages/fr/index';

/**
 * The demo form, in a real browser, in the four languages of the site.
 * The answer of the API is stubbed: a test run must not write to anybody.
 */
for (const [locale, messages] of Object.entries({ fr, en, es, ar })) {
  test(`A visitor of /${locale} sends a demo request`, async ({ page }) => {
    const { fields, submit, success } = messages.landing.demoForm;
    const sent: unknown[] = [];
    await page.route('**/api/public/demo-request', (route) => {
      sent.push(route.request().postDataJSON());
      return route.fulfill({
        json: { success: true, requestId: 'dr_browser_test', confirmationSent: true },
      });
    });
    await page.goto(`/${locale}#demo-form`);
    const field = (name: string) => page.getByRole('textbox', { name, exact: true });

    await field(fields.firstName).fill('Karim');
    await field(fields.lastName).fill('Ben Salem');
    await field(fields.email).fill('direction@ecole-exemple.tn');
    await field(fields.schoolName).fill('École Exemple');
    await page.getByRole('button', { name: submit }).click();

    await expect(page.getByRole('heading', { name: success.title })).toBeVisible();
    await expect(page.getByText(success.description)).toBeVisible();
    expect(sent).toEqual([
      {
        firstName: 'Karim',
        lastName: 'Ben Salem',
        email: 'direction@ecole-exemple.tn',
        schoolName: 'École Exemple',
        studentsCount: '50-200',
        locale,
        elapsedMs: expect.any(Number),
      },
    ]);
  });
}
