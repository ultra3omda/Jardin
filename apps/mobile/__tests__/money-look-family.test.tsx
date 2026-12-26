/** The account of a family in V8: an amount is a figure in ink, and a chip says where it stands. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { formatMoney } from '@ecole-saas/shared';
import { Linking } from 'react-native';

import { semantic, statusColors, type StatusRole } from '@klasso/ui-mobile';
import ParentPaymentsScreen from '@/app/(app)/parent/payments';
import { InvoiceCard } from '@/components/billing/invoice-card';
import type { Invoice } from '@/lib/api/billing';
import { json } from '@/lib/test-utils/fake-api';
import { render } from '@/lib/test-utils/render';
import { PARENT } from '@/lib/test-utils/sessions';
import { backToFrench, listOf, openFor } from './support/in-language';
import { invoiceOf, partPaid } from './support/invoices';
import { inkOf, isUnfolded, lookOfButton, paintedBehind } from './support/look';

const MINE = 'GET /api/billing/my-invoices';
const PAY_AT_SCHOOL =
  "Le paiement en ligne n'est pas encore ouvert : réglez auprès de l'établissement.";

const inFrench = (amount: number) => formatMoney(amount, 'TND', 'fr');
const PAID = { status: 'PAID', paidAmount: 150, balance: 0 };

const openIn = (language: string, ...invoices: object[]) =>
  openFor({ language, user: PARENT }, <ParentPaymentsScreen />, {
    [MINE]: () => listOf(...invoices),
    'POST /api/document-links': ({ body }) =>
      json(201, { url: `${(body as { path: string }).path}?link=two-minutes` }),
  });
const open = (...invoices: object[]) => openIn('fr', ...invoices);

afterEach(async () => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  await backToFrench();
});

describe('what is left to pay', () => {
  it('is written in ink, late or not: a chip says what is late', async () => {
    const screen = await open(
      invoiceOf('i1', { balance: 60, isOverdue: true }),
      invoiceOf('i2', { balance: 90 }),
    );

    expect(inkOf(screen, inFrench(150))).toBe(semantic.text);
    expect(inkOf(screen, `Reste à payer : ${inFrench(60)}`)).toBe(semantic.text);
    expect(paintedBehind(screen, `En retard : ${inFrench(60)}`)).toBe(statusColors.negative.bg);
    expect(screen.allByRole('text', `En retard : ${inFrench(60)}`)).toHaveLength(1);
  });

  it('has no chip while nothing is late', async () => {
    const screen = await open(invoiceOf('i1'));

    expect(screen.shows('En retard')).toBe(false);
  });

  it('says how to pay in a notice of what is planned, not as an error', async () => {
    const screen = await open(invoiceOf('i1'));

    expect(paintedBehind(screen, PAY_AT_SCHOOL)).toBe(statusColors.info.bg);
    expect(screen.allByRole('alert')).toEqual([]);
  });
});

describe('the state of an invoice', () => {
  it.each<[status: string, isOverdue: boolean, word: string, role: StatusRole]>([
    ['PENDING', false, 'À régler', 'info'],
    ['PARTIAL', false, 'Payée en partie', 'caution'],
    ['PAID', false, 'Payée', 'positive'],
    ['PENDING', true, 'En retard', 'negative'],
    ['CANCELLED', false, 'Annulée', 'neutral'],
  ])('%s (late: %s) is « %s », among the %s ones', async (status, isOverdue, word, role) => {
    const invoice = invoiceOf('i1', { status, isOverdue }) as Invoice;
    const screen = await render(<InvoiceCard invoice={invoice} />);

    expect(screen.allByRole('text').map(({ props }) => props.accessibilityLabel)).toEqual([word]);
    expect(paintedBehind(screen, word)).toBe(statusColors[role].bg);
  });

  it('says both when an invoice is late and paid in part', async () => {
    const invoice = partPaid('i1', { isOverdue: true }) as Invoice;
    const screen = await render(<InvoiceCard invoice={invoice} />);

    expect(screen.allByRole('text').map(({ props }) => props.accessibilityLabel)).toEqual([
      'Payée en partie',
      'En retard',
    ]);
  });
});

describe('the invoices that are paid', () => {
  it('wait folded while something is left to pay, their documents one press away', async () => {
    const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const screen = await open(invoiceOf('i1'), invoiceOf('i2', PAID), invoiceOf('i3', PAID));

    expect(screen.shows('Payée')).toBe(false);
    expect(isUnfolded(screen, 'Déjà payées (2)')).toBe(false);

    await screen.press('Déjà payées (2)');

    expect(isUnfolded(screen, 'Déjà payées (2)')).toBe(true);
    expect(screen.allByRole('text', 'Payée')).toHaveLength(2);
    await screen.press('Ouvrir la facture : 2027-000002');
    expect(opened).toHaveBeenCalledTimes(1);

    await screen.press('Déjà payées (2)');
    expect(screen.shows('Payée')).toBe(false);
  });

  it('are not folded once nothing is left to pay', async () => {
    const screen = await open(invoiceOf('i1', PAID), invoiceOf('i2', PAID));

    expect(screen.shows('Déjà payées')).toBe(false);
    expect(screen.allByRole('text', 'Payée')).toHaveLength(2);
  });

  it('are those that are paid in full: one paid in part or cancelled stays in the list', async () => {
    const screen = await open(
      partPaid('i1'),
      invoiceOf('i2', { status: 'CANCELLED', balance: 0 }),
      invoiceOf('i3', PAID),
    );

    expect(isUnfolded(screen, 'Déjà payée (1)')).toBe(false);
    expect(screen.allByRole('text').map(({ props }) => props.accessibilityLabel)).toEqual([
      'Payée en partie',
      'Annulée',
    ]);
    expect(screen.allByRole('button', 'Ouvrir la facture : 2027-000001')).toHaveLength(1);
    expect(screen.allByRole('button', 'Ouvrir la facture : 2027-000002')).toHaveLength(1);
    expect(screen.allByRole('button', 'Ouvrir la facture : 2027-000003')).toEqual([]);
  });

  it('are not folded at all when none is paid in full', async () => {
    const screen = await open(
      invoiceOf('i1'),
      invoiceOf('i2', { status: 'CANCELLED', balance: 0 }),
    );

    expect(screen.shows('Déjà payée')).toBe(false);
    expect(screen.allByRole('text', 'Annulée')).toHaveLength(1);
  });

  it.each([
    ['fr', 1, 'Déjà payée (1)'],
    ['fr', 3, 'Déjà payées (3)'],
    ['en', 1, 'Already paid (1)'],
    ['es', 1, 'Ya pagada (1)'],
    ['es', 3, 'Ya pagadas (3)'],
    ['ar', 1, 'فاتورة واحدة مدفوعة من قبل'],
    ['ar', 2, 'فاتورتان مدفوعتان من قبل'],
    ['ar', 3, '3 فواتير مدفوعة من قبل'],
  ])('are counted in %s as %i is said there', async (language, count, heading) => {
    const paid = Array.from({ length: count }, (_, nth) => invoiceOf(`i${nth + 2}`, PAID));
    const screen = await openIn(language, invoiceOf('i1'), ...paid);

    expect(screen.allByRole('button', heading)).toHaveLength(1);
  });
});

it('offers the documents as bare texts: no button of the page is filled', async () => {
  const screen = await open(partPaid('i1'));

  for (const name of ['Ouvrir la facture : 2027-000001', 'Ouvrir le reçu : 12/01/2027']) {
    expect(lookOfButton(screen, name).backgroundColor).toBe('transparent');
  }
});
