import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { invoice, partPaid, payment, settled } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { Invoice } from '@/lib/api/billing';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import { RecordPaymentModal } from '../_components/record-payment-modal';

const ONE = '/api/billing/invoices/inv-1';
/** Past midnight in Tunis, where the school is; still the 6th for the server. */
const NOW = new Date('2026-10-06T23:30:00.000Z');

const RECORDED = payment({ id: 'pay-2', amount: 250.5, paidAt: NOW.toISOString() });
const afterwards = (overrides: object = {}) =>
  settled({ payments: [payment(), RECORDED], ...overrides });

interface Scene {
  /** As the list has it. */
  of?: object;
  /** As it is when the window reads it again. */
  now?: () => unknown;
  answer?: () => unknown;
}

/** Opens the window; returns what is sent to the API. */
function open({ of = partPaid(), now = () => of, answer = afterwards }: Scene = {}): unknown[] {
  const sent: unknown[] = [];
  fakeSchoolApi({
    [ONE]: now,
    [`${ONE}/payments`]: (_url, init) => {
      sent.push(JSON.parse(String(init?.body)));
      return answer();
    },
  });
  renderScreen(<RecordPaymentModal invoice={of as Invoice} onClose={() => undefined} />);
  return sent;
}

const amountField = () => screen.getByLabelText('Montant');
const record = () => userEvent.click(screen.getByRole('button', { name: 'Encaisser' }));

async function type(field: HTMLElement, text: string): Promise<void> {
  await userEvent.clear(field);
  await userEvent.type(field, text);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  signIn('SCHOOL_ADMIN');
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('recording a payment', () => {
  it('starts from what is left to pay, on the day of the school', () => {
    open();

    expect(amountField()).toHaveValue('250,500');
    expect(screen.getByLabelText('Payé le')).toHaveValue('2026-10-07');
  });

  it('starts from what is left now, when a colleague recorded a payment since the list was read', async () => {
    const sent = open({ now: () => partPaid({ paidAmount: 300, balance: 50.5 }) });

    await waitFor(() => expect(amountField()).toHaveValue('50,500'));
    await record();
    await waitFor(() => expect(sent).toMatchObject([{ amount: 50.5 }]));
  });

  it('keeps the amount that was typed while the invoice was read again', async () => {
    let arrive: (invoice: object) => void = () => undefined;
    open({ now: () => new Promise((resolve) => (arrive = resolve)) });
    await type(amountField(), '20');
    arrive(partPaid({ paidAmount: 300, balance: 50.5 }));

    expect(await screen.findByText(/^50,500\sTND$/)).toBeInTheDocument();
    expect(amountField()).toHaveValue('20');
  });

  it('says that its notes stay with the direction', () => {
    open();

    expect(screen.getByLabelText('Notes')).toHaveAccessibleDescription(
      'Seule la direction les voit, pas les parents.',
    );
  });

  it('offers the four ways a school is paid', () => {
    open();

    const methods = within(screen.getByLabelText('Moyen de paiement')).getAllByRole('option');
    expect(methods.map((option) => option.textContent)).toEqual([
      'Espèces',
      'Chèque',
      'Virement',
      'Carte',
    ]);
  });

  it('sends a number, whatever the decimal sign that was typed', async () => {
    const sent = open();

    await type(amountField(), '100,5');
    await userEvent.selectOptions(screen.getByLabelText('Moyen de paiement'), 'Virement');
    await userEvent.type(screen.getByLabelText('Référence'), 'VIR-12');
    await type(screen.getByLabelText('Payé le'), '2026-10-05');
    await record();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({
      amount: 100.5,
      method: 'bank_transfer',
      reference: 'VIR-12',
      paidOn: '2026-10-05',
    });
  });

  it('says what is left, and gives the receipt', async () => {
    open({
      answer: () =>
        partPaid({
          balance: 150.5,
          payments: [payment(), payment({ id: 'pay-2', paidAt: NOW.toISOString() })],
        }),
    });
    await type(amountField(), '100');
    await record();

    expect(await screen.findByText('Paiement encaissé')).toBeInTheDocument();
    expect(
      screen.getByText(/^100,000\sTND reçus pour la facture 2026-000123\.$/),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Il reste 150,500\sTND à payer\.$/)).toBeInTheDocument();

    const downloaded = fakeSchoolApi({});
    await userEvent.click(screen.getByRole('button', { name: 'Télécharger le reçu' }));
    await waitFor(() => expect(downloaded).toEqual([`${ONE}/payments/pay-2/receipt/pdf`]));
  });

  it('says when nothing is left', async () => {
    open();
    await record();

    expect(await screen.findByText('La facture est entièrement payée.')).toBeInTheDocument();
  });

  it('says when the cash is counted in no till', async () => {
    open({
      answer: () => afterwards({ payments: [payment(), { ...RECORDED, isInTill: false }] }),
    });
    await record();

    expect(
      await screen.findByText('Ces espèces ne sont entrées dans aucune caisse.'),
    ).toBeInTheDocument();
  });
});

describe('a payment that cannot be recorded', () => {
  it('is above what is left', async () => {
    const sent = open();
    await type(amountField(), '250,501');
    await record();

    expect(
      await screen.findByText(/^Il reste 250,500\sTND à payer : écrivez ce montant ou moins\.$/),
    ).toBeInTheDocument();
    expect(amountField()).toHaveAttribute('aria-invalid', 'true');
    expect(sent).toEqual([]);
  });

  it('is above what is left since a colleague recorded another one', async () => {
    open({ answer: () => refuse(400, { code: 'PAYMENT_EXCEEDS_BALANCE', balance: 50.5 }) });
    await record();

    expect(
      await screen.findByText(/^Il reste 50,500\sTND à payer : écrivez ce montant ou moins\.$/),
    ).toBeInTheDocument();
  });

  it('has four decimals', async () => {
    const sent = open();
    await type(amountField(), '10,1234');
    await record();

    expect(
      await screen.findByText('Écrivez trois chiffres au plus après la virgule.'),
    ).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('is a cheque without its number', async () => {
    const sent = open();
    await userEvent.selectOptions(screen.getByLabelText('Moyen de paiement'), 'Chèque');
    await record();

    const number = screen.getByLabelText('Numéro du chèque');
    await waitFor(() => expect(number).toHaveAttribute('aria-invalid', 'true'));
    expect(sent).toEqual([]);

    await userEvent.type(number, '0001234');
    await record();
    await waitFor(() => expect(sent).toMatchObject([{ method: 'cheque', reference: '0001234' }]));
  });

  it('is dated of a day the school has not reached', async () => {
    const sent = open();
    await type(screen.getByLabelText('Payé le'), '2026-10-08');
    await record();

    expect(await screen.findByText("Choisissez aujourd'hui ou un jour passé.")).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('is the second press of a double click', async () => {
    const sent = open();
    await userEvent.dblClick(screen.getByRole('button', { name: 'Encaisser' }));

    expect(await screen.findByText('Paiement encaissé')).toBeInTheDocument();
    expect(sent).toHaveLength(1);
  });

  it('is refused, and the window says why without losing what was typed', async () => {
    open({ answer: () => refuse(409, { code: 'INVOICE_CANCELLED' }) });
    await type(amountField(), '100');
    await record();

    expect(await screen.findByRole('alert')).toHaveTextContent("Le paiement n'est pas enregistré.");
    expect(amountField()).toHaveValue('100');
  });

  it('is not said to be missing when a colleague has just recorded the same one', async () => {
    open({ answer: () => refuse(409, { code: 'DUPLICATE_PAYMENT' }) });
    await record();

    const refusal = await screen.findByRole('alert');
    expect(refusal).toHaveTextContent("Ce paiement vient d'être enregistré.");
    expect(refusal).not.toHaveTextContent("Le paiement n'est pas enregistré.");
  });

  it('may be recorded or not when the connection is lost, and the window says so', async () => {
    const lost = () => {
      throw new TypeError('Failed to fetch');
    };
    open({ answer: lost });
    await record();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nous ne savons pas si le paiement est enregistré.',
    );
  });
});

readsInArabic('recording a payment', {
  role: 'SCHOOL_ADMIN',
  page: () => (
    <RecordPaymentModal
      invoice={partPaid({ studentName: 'ياسمين بن علي' }) as Invoice}
      onClose={() => undefined}
    />
  ),
  routes: {
    [ONE]: () => partPaid({ studentName: 'ياسمين بن علي' }),
    [`${ONE}/payments`]: () =>
      afterwards({ payments: [payment(), { ...RECORDED, isInTill: false }] }),
  },
  open: async (user) => {
    await user.click(document.querySelector('button[type="submit"]')!);
    await waitFor(() => expect(document.querySelector('form')).toBeNull());
  },
  nothing: { [ONE]: () => invoice({ studentName: 'ياسمين بن علي' }) },
});
