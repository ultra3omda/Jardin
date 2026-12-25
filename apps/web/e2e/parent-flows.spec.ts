import { test } from '@playwright/test';

import fr from '../messages/fr/index';
import { openDemoAs, openPage } from './demo-account';

/** Every page of a parent opens, whether or not the school has something to show there. */
const PAGES: [path: string, title: string][] = [
  ['/payments', 'Mes factures'],
  ['/notes', fr.marks.ofChildren],
  ['/bulletins', fr.reportCards.title],
  ['/messages', fr.conversations.title],
  ['/announcements', fr.announcements.title],
  ['/absences', fr.rollCall.family.title],
  ['/schedule', fr.schedule.title],
];

for (const [path, title] of PAGES) {
  test(`A parent opens ${path}`, async ({ page }) => {
    await openDemoAs(page, 'parent');
    await openPage(page, path, title);
  });
}
