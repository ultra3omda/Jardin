import { expect, test } from '@playwright/test';

const EMAIL = process.env.SUPER_ADMIN_EMAIL ?? '';
const PASSWORD = process.env.SUPER_ADMIN_PASSWORD ?? '';

/** The platform opens a school. Runs where an account of the platform is given in the environment. */
test('The platform opens a school, and reads the addresses to give', async ({ page }) => {
  test.skip(!EMAIL || !PASSWORD, 'SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD are not set');
  const code = `e2e-${Date.now().toString(36)}`;

  await page.goto('/login');
  await page.getByLabel('E-mail').fill(EMAIL);
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });

  await page.getByRole('link', { name: 'Écoles', exact: true }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Écoles' })).toBeVisible();
  await page.getByRole('link', { name: 'Nouvelle école' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Nouvelle école' })).toBeVisible();

  await page.getByLabel("Nom de l'école").fill(`Test ${code}`);
  await page.getByLabel('Identifiant').fill(code);
  await page.getByLabel('Prénom').fill('Test');
  await page.getByLabel('Nom', { exact: true }).fill('Direction');
  await page.getByLabel('Adresse e-mail').fill(`direction@${code}.test`);
  await page.getByLabel(/^Envoyer l'invitation par e-mail/).uncheck();
  await page.getByRole('button', { name: "Créer l'école" }).click();

  const created = `L'école « Test ${code} » est créée`;
  await expect(page.getByRole('heading', { level: 1, name: created })).toBeVisible();
  const address = page.getByLabel('Page de connexion', { exact: true });
  await expect(address).toHaveValue(new RegExp(`/t/${code}/login$`));
});
