import type { Messages } from 'next-intl';
import { expect, it } from 'vitest';

import { LOCALES, MESSAGES } from '@/lib/test-utils/in-locale';

/** A page about money: its name in the menu, then the title it opens with. */
const PAGES: [name: keyof Messages['shell']['pages'], title: (texts: Messages) => string][] = [
  ['billing', ({ invoices }) => invoices.title],
  ['feeTypes', ({ fees }) => fees.title],
  ['feeAssign', ({ fees }) => fees.owed.title],
  ['feeUnpaid', ({ unpaid }) => unpaid.title],
  ['payments', ({ invoices }) => invoices.paymentsTitle],
  ['myInvoices', ({ invoices }) => invoices.familyTitle],
  ['cashRegister', ({ caisse }) => caisse.title],
  ['cashClosures', ({ caisse }) => caisse.closuresTitle],
  ['expenses', ({ expenses }) => expenses.title],
  ['suppliers', ({ suppliers }) => suppliers.title],
  ['subscription', ({ subscription }) => subscription.title],
];

it.each(LOCALES)('a page about money opens with the name it has in the menu (%s)', (locale) => {
  const texts = MESSAGES[locale];

  expect(PAGES.map(([, titleOf]) => titleOf(texts))).toEqual(
    PAGES.map(([name]) => texts.shell.pages[name]),
  );
});
