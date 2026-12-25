import { expect, test } from '@playwright/test';

import fr from '../messages/fr/index';
import { openDemoAs } from './demo-account';

/** What the direction sets up before marks can be given: the subjects and the terms. */
test.beforeEach(({ page }) => openDemoAs(page, 'management'));

test('A subject that is added shows with its coefficient', async ({ page }) => {
  await page.goto('/settings/subjects');
  await expect(page.getByRole('heading', { level: 1, name: fr.subjects.title })).toBeVisible();

  await page.getByRole('button', { name: fr.subjects.new }).click();
  const dialog = page.getByRole('dialog', { name: fr.subjects.new });
  const name = `Informatique ${Date.now().toString(36)}`;
  await dialog.getByLabel(fr.fields.name).fill(name);
  await dialog.getByLabel(fr.subjects.emoji).fill('💻');
  await dialog.getByLabel(fr.subjects.coefficient).fill('2');
  await dialog.getByRole('button', { name: fr.common.create }).click();

  await expect(dialog).toHaveCount(0);
  const row = page.getByRole('row', { name });
  await expect(row.getByRole('cell', { name: '2', exact: true })).toBeVisible();
});

test('A term that is added is open', async ({ page }) => {
  await page.goto('/settings/grade-periods');
  await expect(page.getByRole('heading', { level: 1, name: fr.terms.title })).toBeVisible();

  await page.getByRole('button', { name: fr.terms.new }).click();
  const dialog = page.getByRole('dialog', { name: fr.terms.new });
  const name = `Trimestre ${Date.now().toString(36)}`;
  await dialog.getByLabel(fr.fields.name).fill(name);
  await dialog.getByLabel(fr.fields.startDate).fill('2026-03-01');
  await dialog.getByLabel(fr.fields.endDate).fill('2026-06-30');
  await dialog.getByRole('button', { name: fr.common.create }).click();

  await expect(dialog).toHaveCount(0);
  const row = page.getByRole('row', { name });
  await expect(row.getByRole('cell', { name: fr.terms.open, exact: true })).toBeVisible();
});
