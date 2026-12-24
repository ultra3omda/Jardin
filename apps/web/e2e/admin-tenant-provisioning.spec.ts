import { test, expect } from '@playwright/test';

import fr from '../messages/fr/index';

const { auth, fields, platform, schools } = fr;

const SUPER_EMAIL = process.env.SUPER_ADMIN_EMAIL;
const SUPER_PASSWORD = process.env.SUPER_ADMIN_PASSWORD;

// Skip locally / in CI unless super_admin creds are provided as env vars.
// CI can set these from secrets when a seeded super_admin is available.
test.describe('Super_admin tenant provisioning', () => {
  test.skip(!SUPER_EMAIL || !SUPER_PASSWORD, 'SUPER_ADMIN_EMAIL/PASSWORD env not set');

  test('login → create tenant → see URLs', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(fields.email, { exact: true }).fill(SUPER_EMAIL!);
    await page.getByLabel(auth.password, { exact: true }).fill(SUPER_PASSWORD!);
    await page.getByRole('button', { name: auth.signIn, exact: true }).click();
    await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });

    await page.goto('/admin/tenants');
    await expect(
      page.getByRole('heading', { level: 1, name: platform.schools.title, exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: platform.newSchool.title, exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/tenants\/new$/);

    const uniqueSlug = `e2e-${Date.now().toString(36)}`;
    await page.getByLabel(fields.schoolName, { exact: true }).fill(`E2E ${uniqueSlug}`);
    await page.getByLabel(fields.schoolCode, { exact: true }).fill(uniqueSlug);
    await page.getByLabel(fields.firstName, { exact: true }).fill('E2E');
    await page.getByLabel(fields.lastName, { exact: true }).fill('Test');
    await page.getByLabel(fields.email, { exact: true }).fill(`admin@${uniqueSlug}.test`);
    await page.getByLabel(platform.newSchool.sendNow, { exact: true }).uncheck();

    await page.getByRole('button', { name: platform.newSchool.submit, exact: true }).click();

    // The addresses to pass on: the one that invites the director, and the one of the school.
    const address = (name: string) => page.getByRole('textbox', { name, exact: true });
    await expect(page.getByRole('heading', { level: 1, name: uniqueSlug })).toBeVisible({
      timeout: 15_000,
    });
    await expect(address(schools.invitation.directorLink)).toHaveValue(/\/register\?token=./);
    await expect(address(schools.addresses.signIn)).toHaveValue(
      new RegExp(`/t/${uniqueSlug}/login$`),
    );
  });
});
