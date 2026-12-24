import { expect, test } from '@playwright/test';

import fr from '../messages/fr/index';
import { openDemoAs, openPage } from './demo-account';

/** Every page of a teacher opens, whether or not the school has something to show there. */
const PAGES: [path: string, title: string][] = [
  ['/evaluations', fr.evaluations.title],
  ['/notes', fr.marks.entry],
  ['/absences', fr.rollCall.title],
  ['/homework', fr.homework.title],
  ['/schedule', fr.schedule.mine],
  ['/messages', fr.conversations.title],
  ['/announcements', fr.announcements.title],
];

test('The first page of a teacher shows its figures', async ({ page }) => {
  await openDemoAs(page, 'teacher');

  await expect(page.getByRole('link', { name: /Évaluations à noter/ })).toBeVisible();
});

for (const [path, title] of PAGES) {
  test(`A teacher opens ${path}`, async ({ page }) => {
    await openDemoAs(page, 'teacher');
    await openPage(page, path, title);
  });
}
