import { expect, test } from '@playwright/test';

import fr from '../messages/fr/index';

const { auth, fields, platform, schools } = fr;

const EMAIL = process.env.SUPER_ADMIN_EMAIL ?? '';
const PASSWORD = process.env.SUPER_ADMIN_PASSWORD ?? '';

/** The platform opens a school. Runs where an account of the platform is given in the environment. */
test('The platform opens a school, and reads the addresses to give', async ({ page }) => {
  test.skip(!EMAIL || !PASSWORD, 'SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD are not set');
  const code = `e2e-${Date.now().toString(36)}`;
  const name = `Test ${code}`;
  const type = (label: string, text: string) => page.getByLabel(label, { exact: true }).fill(text);
  const isOn = (title: string) =>
    expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible({
      timeout: 15_000,
    });

  await page.goto('/login');
  await type(fields.email, EMAIL);
  await type(auth.password, PASSWORD);
  await page.getByRole('button', { name: auth.signIn, exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });

  await page.getByRole('link', { name: platform.schools.title, exact: true }).first().click();
  await isOn(platform.schools.title);
  await page.getByRole('link', { name: platform.newSchool.title, exact: true }).first().click();
  await isOn(platform.newSchool.title);

  await type(fields.schoolName, name);
  await type(fields.schoolCode, code);
  await type(fields.firstName, 'Test');
  await type(fields.lastName, 'Direction');
  await type(fields.email, `direction@${code}.test`);
  await page.getByLabel(platform.newSchool.sendNow, { exact: true }).uncheck();
  await page.getByRole('button', { name: platform.newSchool.submit, exact: true }).click();

  await isOn(schools.created.title.replace('{name}', name));
  const address = (label: string) => page.getByRole('textbox', { name: label, exact: true });
  await expect(address(schools.invitation.directorLink)).toHaveValue(/\/register\?token=./);
  await expect(address(schools.addresses.signIn)).toHaveValue(new RegExp(`/t/${code}/login$`));
});
