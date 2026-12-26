/** The window speaks of the payment that was just recorded, whatever became of the answer. */
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { invoice, partPaid, payment, settled } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { Invoice } from '@/lib/api/billing';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { RecordPaymentModal } from '../_components/record-payment-modal';

const ONE = '/api/billing/invoices/inv-1';
const DOUBT = /^Nous ne savons pas si le paiement est enregistré\./;
const ONCE = "Ce paiement était déjà enregistré : il n'est compté qu'une fois.";

const theirs = payment({ id: 'theirs', amount: 200, paidAt: '2026-10-06T09:30:00.000Z' });
const mine = (overrides: object = {}) => payment({ id: 'mine', amount: 50, ...overrides });
/** The invoice of the list, once 50 dinars more are received. */
const recorded = partPaid({ paidAmount: 150, balance: 200.5, payments: [payment(), mine()] });

interface School {
  /** The invoice as the API has it. Nothing when it cannot be read. */
  stored: object | null;
  /** What becomes of the payment, the first time it is sent, then the next ones. */
  pay: (nth: number) => unknown;
}

const lost = (): never => {
  throw new TypeError('Failed to fetch');
};

/** Opens the window on an invoice of the list; returns the payments that are sent. */
function open(listed: object, school: School): unknown[] {
  const sent: unknown[] = [];
  fakeSchoolApi({
    [ONE]: () => school.stored ?? lost(),
    [`${ONE}/payments`]: (_url, init) => {
      sent.push(JSON.parse(String(init?.body)));
      return school.pay(sent.length);
    },
  });
  renderScreen(<RecordPaymentModal invoice={listed as Invoice} onClose={() => undefined} />);
  return sent;
}

const field = (label: string) => screen.getByLabelText(label);
const record = () => userEvent.click(screen.getByRole('button', { name: 'Encaisser' }));

async function pay(amount: string) {
  await userEvent.clear(field('Montant'));
  await userEvent.type(field('Montant'), amount);
  await record();
}

/** The window says what was received, and its receipt is the one of that payment. */
async function expectReceived(amount: string, id: string) {
  expect(await screen.findByText('Paiement encaissé')).toBeInTheDocument();
  const said = `${amount} TND reçus pour la facture 2026-000123.`;
  expect(screen.getByRole('dialog').textContent?.replace(/\s/g, ' ')).toContain(said);
  const downloaded = fakeSchoolApi({});
  await userEvent.click(screen.getByRole('button', { name: 'Télécharger le reçu' }));
  await waitFor(() => expect(downloaded).toEqual([`${ONE}/payments/${id}/receipt/pdf`]));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-06T10:00:00.000Z') });
  signIn('SCHOOL_ADMIN');
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('the payment that was just recorded', () => {
  it('is not the one of a colleague, which the list did not know', async () => {
    const school: School = {
      stored: partPaid({ paidAmount: 200, balance: 150.5, payments: [theirs] }),
      // The first received first: dated of yesterday, mine comes before.
      pay: () => partPaid({ balance: 100.5, payments: [mine(), theirs] }),
    };
    open(invoice(), school);
    expect(await screen.findByText(/^150,500\sTND$/)).toBeInTheDocument();
    await pay('50');

    await expectReceived('50,000', 'mine');
  });

  it('is told apart by its amount when the invoice could not be read again', async () => {
    open(invoice(), {
      stored: null,
      pay: () => partPaid({ balance: 100.5, payments: [mine(), theirs] }),
    });
    await pay('50');

    await expectReceived('50,000', 'mine');
  });

  it('is the one the API names, when a colleague recorded the same at the same moment', async () => {
    const same = mine({ id: 'theirs' });
    open(invoice(), {
      stored: invoice(),
      pay: () => ({ ...partPaid({ payments: [same, mine()] }), recordedPaymentId: 'mine' }),
    });
    await pay('50');

    await expectReceived('50,000', 'mine');
  });
});

describe('a payment that the browser sent again by itself', () => {
  /** The API refuses the second one, and says which one it has. */
  const twice = (amount = 50) =>
    refuse(409, {
      code: 'DUPLICATE_PAYMENT',
      payment: { id: 'mine', amount, invoiceNumber: '2026-000123' },
    });

  it('is said to be recorded, counted once, with its receipt', async () => {
    const school: School = {
      stored: partPaid(),
      pay: () => {
        school.stored = recorded;
        return twice();
      },
    };
    const sent = open(partPaid(), school);
    await pay('50');

    expect(await screen.findByText(ONCE)).toBeInTheDocument();
    expect(screen.getByText(/^Il reste 200,500\sTND à payer\.$/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await expectReceived('50,000', 'mine');
    expect(sent).toHaveLength(1);
  });

  it('is said with its own amount when nothing is left to pay', async () => {
    const all = mine({ amount: 250.5 });
    const school: School = {
      stored: partPaid(),
      pay: () => {
        school.stored = settled({ payments: [payment(), all] });
        return twice(250.5);
      },
    };
    open(partPaid(), school);
    await record();

    expect(await screen.findByText(ONCE)).toBeInTheDocument();
    expect(screen.getByText('La facture est entièrement payée.')).toBeInTheDocument();
    await expectReceived('250,500', 'mine');
  });

  it('is said to be recorded as soon as the invoice can be read, when it could not at once', async () => {
    const school: School = {
      stored: partPaid(),
      pay: () => {
        school.stored = null;
        return twice();
      },
    };
    open(partPaid(), school);
    await pay('50');
    expect(await screen.findByText(/^Ce paiement vient d'être enregistré\./)).toBeInTheDocument();

    school.stored = recorded;
    act(() => void window.dispatchEvent(new Event('visibilitychange')));

    expect(await screen.findByText(ONCE)).toBeInTheDocument();
    await expectReceived('50,000', 'mine');
  });

  it('is another one when the window knew the first: it is not taken, and stays typed', async () => {
    open(recorded, { stored: recorded, pay: () => twice() });
    await pay('50');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Pour en ajouter un autre du même montant, attendez quelques secondes.',
    );
    expect(field('Montant')).toHaveValue('50');
    expect(screen.queryByText(ONCE)).not.toBeInTheDocument();
    expect(screen.queryByText('Paiement encaissé')).not.toBeInTheDocument();
  });
});

describe('a payment whose answer was lost', () => {
  it('is looked for at once, and said to be recorded with its receipt', async () => {
    const school: School = {
      stored: partPaid(),
      pay: () => {
        school.stored = recorded;
        return lost();
      },
    };
    const sent = open(partPaid(), school);
    await pay('50');

    await expectReceived('50,000', 'mine');
    expect(sent).toHaveLength(1);
  });

  it('is looked for before it is sent again: it is counted once', async () => {
    const school: School = {
      stored: partPaid(),
      pay: () => {
        school.stored = null;
        return lost();
      },
    };
    const sent = open(partPaid(), school);
    await pay('50');
    expect(await screen.findByText(DOUBT)).toHaveTextContent('il ne sera pas compté deux fois');
    // Another amount would be another payment.
    expect(field('Montant')).toBeDisabled();
    expect(field('Montant')).toHaveValue('50');

    // The connection is still down, then it is back.
    await record();
    expect(await screen.findByText(DOUBT)).toBeInTheDocument();
    school.stored = recorded;
    await record();

    // It was pressed twice.
    expect(await screen.findByText(ONCE)).toBeInTheDocument();
    await expectReceived('50,000', 'mine');
    expect(sent).toHaveLength(1);
  });

  it('is sent again, the same, when it never arrived', async () => {
    const sent = open(partPaid(), {
      stored: partPaid(),
      pay: (nth) => (nth === 1 ? lost() : recorded),
    });
    await pay('50');
    await screen.findByText(DOUBT);
    await record();

    await expectReceived('50,000', 'mine');
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
  });

  it('is found when the first one arrived while it was sent again', async () => {
    const school: School = {
      stored: partPaid(),
      pay: (nth) => {
        if (nth === 1) return lost();
        school.stored = recorded;
        return refuse(409, { code: 'DUPLICATE_PAYMENT' });
      },
    };
    open(partPaid(), school);
    await pay('50');
    await screen.findByText(DOUBT);
    await record();

    await expectReceived('50,000', 'mine');
  });

  it('is said to be recorded as soon as the invoice is read again, without a press', async () => {
    const school: School = {
      stored: partPaid(),
      pay: () => {
        school.stored = null;
        return lost();
      },
    };
    open(partPaid(), school);
    await pay('50');
    await screen.findByText(DOUBT);

    school.stored = recorded;
    act(() => void window.dispatchEvent(new Event('visibilitychange')));

    await expectReceived('50,000', 'mine');
  });

  it('is free to be corrected once it is known that it was refused', async () => {
    open(partPaid(), {
      stored: partPaid(),
      pay: (nth) =>
        nth === 1 ? lost() : refuse(400, { code: 'PAYMENT_EXCEEDS_BALANCE', balance: 20 }),
    });
    await pay('50');
    await screen.findByText(DOUBT);
    await record();

    expect(await screen.findByText(/^Il reste 20,000\sTND à payer/)).toBeInTheDocument();
    expect(field('Montant')).toBeEnabled();
  });
});
