import { expect, test, type Locator, type Page } from '@playwright/test';

import fr from '../messages/fr/index';
import { openDemoAs, openPage } from './demo-account';

const t = fr.invoices;
/** Of the year, then of the invoice in that year: "2027-000123". */
const NUMBER = /\d{4}-\d{6}/;

/** What the direction asks the families to pay, and what it receives from them. */
test.beforeEach(async ({ page }) => {
  await openDemoAs(page, 'management');
  await openPage(page, '/billing', t.title);
});

test('The page opens on what is billed, received, awaited and late', async ({ page }) => {
  const totals = page.getByRole('group', { name: t.figures, exact: true });

  await expect(totals.getByRole('term')).toHaveText([t.billed, t.received, t.awaited, t.late]);
  await expect(totals.getByText(/^[\d\s]+,\d{3}\sTND$/)).toHaveCount(4);
});

test('An invoice that is created is found by its number, waiting to be paid', async ({ page }) => {
  const row = await find(page, await createInvoice(page));

  await expect(cell(row, t.status.PENDING)).toBeVisible();
  await expect(cell(row, '500,000 TND')).toHaveCount(2);
});

test('The state of an invoice follows what is paid of it', async ({ page }) => {
  const row = await find(page, await createInvoice(page));

  await receive(page, row, '200');
  await expect(cell(row, t.status.PARTIAL)).toBeVisible();
  await expect(cell(row, '300,000 TND')).toBeVisible();

  await receive(page, row);
  await expect(cell(row, t.status.PAID)).toBeVisible();
  await expect(row.getByRole('button', { name: t.receiveIt })).toHaveCount(0);
});

const cell = (row: Locator, name: string) => row.getByRole('cell', { name, exact: true });

/** Bills 500 dinars, and gives the number that the school gave to the invoice. */
async function createInvoice(page: Page): Promise<string> {
  await page.getByRole('button', { name: t.new }).click();
  const dialog = page.getByRole('dialog', { name: t.new });
  await dialog.getByLabel(fr.fields.title).fill('Sortie au musée');
  await dialog.getByLabel(t.lineLabel.replace('{number}', '1')).fill('Entrée et transport');
  await dialog.getByLabel(t.linePrice.replace('{number}', '1')).fill('500');
  await dialog.getByRole('button', { name: t.create }).click();
  await expect(dialog).toHaveCount(0);

  const news = await page.getByRole('status').getByText(NUMBER).innerText();
  return NUMBER.exec(news)?.[0] ?? '';
}

/** Searches the list for one invoice: a school has more of them than a page can show. */
async function find(page: Page, number: string): Promise<Locator> {
  const invoices = page.getByRole('region', { name: t.title, exact: true });
  await invoices.getByRole('searchbox').fill(number);
  const rows = invoices.getByRole('row').filter({ hasNot: page.getByRole('columnheader') });
  await expect(rows).toHaveCount(1);
  return rows.filter({ hasText: number });
}

/** Records a payment in cash: what is left to pay, unless another amount is given. */
async function receive(page: Page, row: Locator, amount?: string): Promise<void> {
  await row.getByRole('button', { name: t.receiveIt }).click();
  const form = page.getByRole('dialog', { name: t.receive });
  if (amount) await form.getByLabel(t.amount).fill(amount);
  await form.getByRole('button', { name: t.receiveIt, exact: true }).click();

  const received = page.getByRole('dialog', { name: t.receivedTitle });
  await received.getByRole('button', { name: fr.common.close, exact: true }).click();
  await expect(received).toHaveCount(0);
}
