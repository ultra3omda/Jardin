import { expect, test } from '@playwright/test';

import fr from '../messages/fr/index';
import { openDemoAs } from './demo-account';

/** The people and the classes of a school are kept: they are still there once the page is reloaded. */
test.beforeEach(({ page }) => openDemoAs(page, 'management'));

test('A teacher who is added receives a password, and stays in the list', async ({ page }) => {
  await page.goto('/teachers');
  await expect(page.getByRole('heading', { level: 1, name: 'Enseignants' })).toBeVisible();

  // A school without teachers offers it twice: above the list, and in its place.
  await page.getByRole('button', { name: 'Ajouter un enseignant' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Ajouter un enseignant' });
  const stamp = Date.now().toString(36);
  const email = `prof.e2e.${stamp}@demo-ecole.klasso.tn`;
  await dialog.getByLabel('Prénom', { exact: true }).fill('Test');
  await dialog.getByLabel('Nom', { exact: true }).fill(`Prof ${stamp}`);
  await dialog.getByLabel('E-mail', { exact: true }).fill(email);
  await dialog.getByRole('button', { name: fr.common.create }).click();

  const password = page.getByRole('dialog', { name: fr.accounts.password });
  await password.getByRole('button', { name: fr.accounts.passwordNoted }).click();

  await expect(page.getByText(email)).toBeVisible();
  await page.reload();
  await expect(page.getByText(email)).toBeVisible();
});

test('A class can be created, renamed, then deleted', async ({ page }) => {
  await page.goto('/classes');
  await expect(page.getByRole('heading', { level: 1, name: 'Classes' })).toBeVisible();
  const stamp = Date.now().toString(36);
  const name = `CM1 ${stamp}`;
  const renamed = `CM2 ${stamp}`;
  const dialog = page.getByRole('dialog');
  const row = (of: string) => page.getByRole('listitem').filter({ hasText: of });

  await page.getByRole('button', { name: 'Nouvelle classe' }).first().click();
  await dialog.getByLabel('Nom', { exact: true }).fill(name);
  await dialog.getByLabel('Niveau', { exact: true }).fill('CM1');
  await dialog.getByRole('button', { name: 'Créer la classe' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row(name)).toBeVisible();

  await row(name).getByRole('button', { name: fr.common.edit }).click();
  await dialog.getByLabel('Nom', { exact: true }).fill(renamed);
  await dialog.getByRole('button', { name: fr.common.save }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row(renamed)).toBeVisible();

  await row(renamed).getByRole('button', { name: fr.common.delete }).click();
  await dialog.getByRole('button', { name: fr.common.delete }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row(renamed)).toHaveCount(0);
});
