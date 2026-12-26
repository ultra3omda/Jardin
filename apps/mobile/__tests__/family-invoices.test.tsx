/** What a family has paid and still has to pay, on the phone and in the build for the browser. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { formatMoney } from '@ecole-saas/shared';
import { Linking, Platform } from 'react-native';

import ParentPaymentsScreen from '@/app/(app)/parent/payments';
import { API_BASE_URL } from '@/lib/api/client';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import type { Screen } from '@/lib/test-utils/render';
import { PARENT } from '@/lib/test-utils/sessions';
import { backToFrench, listOf, openFor, type Routes } from './support/in-language';
import { NUMBER_IN_ARABIC, invoiceOf, partPaid, paymentOf } from './support/invoices';

const MINE = 'GET /api/billing/my-invoices';

const openIn = (language: string, routes: Routes) =>
  openFor({ language, user: PARENT }, <ParentPaymentsScreen />, routes);

const inFrench = (amount: number) => formatMoney(amount, 'TND', 'fr');

function expectArabic(screen: Screen, ...texts: string[]) {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}

/** The few browser functions used to save a file. */
function installBrowser() {
  const link = { href: '', download: '', click: jest.fn() };
  Object.assign(globalThis, { document: { createElement: () => link } });
  jest.replaceProperty(Platform, 'OS', 'web');
  jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file');
  return link;
}

const pdf = () => new Response('%PDF', { headers: { 'Content-Type': 'application/pdf' } });

afterEach(async () => {
  await backToFrench();
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'document');
});

it('adds what is left to pay for all the children, a part-paid invoice for its rest only', async () => {
  const screen = await openIn('fr', {
    [MINE]: () =>
      listOf(
        partPaid('i1', { studentName: 'Lina', amount: 900, paidAmount: 600.1, balance: 299.9 }),
        invoiceOf('i2', { studentName: 'Adam', amount: 0.2, balance: 0.2, isOverdue: true }),
        invoiceOf('i3', { studentName: 'Adam', status: 'PAID', paidAmount: 150, balance: 0 }),
      ),
  });

  expect(screen.texts()).toEqual(
    expect.arrayContaining(['Reste à payer', inFrench(300.1), `En retard : ${inFrench(0.2)}`]),
  );
  expect(screen.shows(`Reste à payer : ${inFrench(299.9)}`)).toBe(true);
  expect(screen.shows(`${inFrench(600.1)} payés sur ${inFrench(900)}`)).toBe(true);
  expect(screen.shows("réglez auprès de l'établissement")).toBe(true);
  expect(screen.shows('Tout est réglé')).toBe(false);
});

it('says for which child each invoice is, and what was received, in Arabic', async () => {
  const payments = [
    paymentOf('p1', 50),
    paymentOf('p2', 30.5, { method: 'cheque', paidAt: '2027-01-14T23:30:00.000Z' }),
  ];
  const screen = await openIn('ar', {
    [MINE]: () =>
      listOf(
        partPaid('i1', { paidAmount: 80.5, balance: 69.5, payments, isOverdue: true }),
        invoiceOf('i2', { studentName: 'آدم بن علي', status: 'CANCELLED', balance: 0 }),
      ),
  });

  expectArabic(screen, 'لينا بن علي', 'آدم بن علي', 'ملغاة', 'مدفوعة جزئيًا', 'متأخرة');
  expectArabic(screen, 'الدفوعات المقبوضة', 'نقدًا', 'شيك');
  // Half past eleven in Greenwich is the next day at the school.
  expectArabic(screen, '12‏/01‏/2027', '15‏/01‏/2027');
});

it('asks for nothing once everything is paid', async () => {
  const screen = await openIn('fr', {
    [MINE]: () => listOf(invoiceOf('i1', { status: 'PAID', paidAmount: 150, balance: 0 })),
  });

  expect(screen.shows('Reste à payer')).toBe(false);
  expect(screen.shows("réglez auprès de l'établissement")).toBe(false);
  expect(screen.shows('Tout est réglé')).toBe(true);
  expect(screen.shows('Payée')).toBe(true);
});

it('opens the invoice and the receipts in the browser of the phone', async () => {
  const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const screen = await openIn('fr', {
    [MINE]: () => listOf(partPaid('i1')),
    'POST /api/document-links': ({ body }) =>
      json(201, { url: `${(body as { path: string }).path}?link=two-minutes` }),
  });

  await screen.press('Ouvrir la facture : 2027-000001');
  await screen.press('Ouvrir le reçu : 12/01/2027');

  expect(opened.mock.calls).toEqual([
    [`${API_BASE_URL}/api/billing/invoices/i1/pdf?link=two-minutes`],
    [`${API_BASE_URL}/api/billing/invoices/i1/payments/p1/receipt/pdf?link=two-minutes`],
  ]);
});

it('says that a document was not opened, and why', async () => {
  const screen = await openIn('ar', {
    [MINE]: () => listOf(invoiceOf('i1')),
    'POST /api/document-links': () => json(503, { message: 'indisponible' }),
  });

  await screen.press(`فتح الفاتورة: ${NUMBER_IN_ARABIC}`);

  expectArabic(screen, 'لم تُفتح الفاتورة.');
});

it('gives the invoice and the receipts in the browser', async () => {
  const link = installBrowser();
  const screen = await openIn('fr', {
    [MINE]: () => listOf(partPaid('i1')),
    'GET /api/billing/invoices/i1/pdf': pdf,
    'GET /api/billing/invoices/i1/payments/p1/receipt/pdf': pdf,
  });

  await screen.press('Télécharger la facture : 2027-000001');
  expect(link).toMatchObject({ href: 'blob:file', download: 'facture-2027-000001.pdf' });

  await screen.press('Télécharger le reçu : 12/01/2027');
  expect(link.download).toBe('recu-2027-000001.pdf');
  expect(link.click).toHaveBeenCalledTimes(2);
});

it('says that a document was not downloaded, and why', async () => {
  installBrowser();
  const screen = await openIn('ar', {
    [MINE]: () => listOf(invoiceOf('i1')),
    'GET /api/billing/invoices/i1/pdf': () => json(404, { code: 'INVOICE_NOT_FOUND' }),
  });

  await screen.press(`تنزيل الفاتورة: ${NUMBER_IN_ARABIC}`);

  expectArabic(screen, 'لم تُنزَّل الفاتورة.', 'هذه الفاتورة غير موجودة');
});
