/** Cash that the open till will not take: the window says so before anything is recorded. */
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { partPaid } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { openTill } from '@/lib/api/__tests__/fake-till';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { Invoice } from '@/lib/api/billing';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { RecordPaymentModal } from '../../billing/_components/record-payment-modal';
import { CreateExpenseModal } from '../../depenses/create-expense-modal';

const NOW = new Date('2026-10-07T09:00:00.000Z');
/** Past midnight in Tunis: the 6th at the school, the 5th for the server. */
const OPENED_ON_THE_6TH = openTill({ openedAt: '2026-10-05T23:30:00.000Z' });

const A_PAYMENT = {
  window: () => <RecordPaymentModal invoice={partPaid() as Invoice} onClose={() => undefined} />,
  dayField: 'Payé le',
  noTill: "Aucune caisse n'est ouverte : ces espèces n'entreront dans aucune caisse.",
  openedLater: "La caisse a été ouverte le 06/10/2026 : les espèces reçues avant n'y entrent pas.",
  inTill: '',
};
const AN_EXPENSE = {
  window: () => <CreateExpenseModal onClose={() => undefined} />,
  dayField: 'Date',
  noTill: "Aucune caisse n'est ouverte : ces espèces ne sortiront d'aucune caisse.",
  openedLater:
    "La caisse a été ouverte le 06/10/2026 : les espèces dépensées avant n'en sortent pas.",
  inTill: 'Payée en espèces, la dépense sort de la caisse ouverte.',
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  signIn('SCHOOL_ADMIN');
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe.each([
  ['a payment', A_PAYMENT],
  ['an expense', AN_EXPENSE],
])('the cash of %s', (_, { window, dayField, noTill, openedLater, inTill }) => {
  /** Opens the window while the till is `till`, once that is known. */
  async function open(till: () => unknown): Promise<void> {
    const requested = fakeSchoolApi({
      '/api/cash-register/current': till,
      '/api/billing/invoices/inv-1': () => partPaid(),
      '/api/suppliers': () => [],
    });
    renderScreen(window());
    await waitFor(() => expect(requested).toContain('/api/cash-register/current'));
  }
  const method = () => screen.getByLabelText('Moyen de paiement');
  const day = () => screen.getByLabelText(dayField);
  const paidOn = (value: string) => fireEvent.change(day(), { target: { value } });

  it('goes through no till while none is open', async () => {
    await open(() => null);

    await waitFor(() => expect(method()).toHaveAccessibleDescription(noTill));
    await userEvent.selectOptions(method(), 'Virement');
    expect(method()).toHaveAccessibleDescription('');
  });

  it('does not go through a till that was opened later, by the clock of the school', async () => {
    await open(() => OPENED_ON_THE_6TH);
    paidOn('2026-10-05');

    await waitFor(() => expect(day()).toHaveAccessibleDescription(openedLater));
    expect(method()).toHaveAccessibleDescription('');

    paidOn('2026-10-06');
    expect(day()).toHaveAccessibleDescription('');
    expect(method()).toHaveAccessibleDescription(inTill);

    paidOn('2026-10-05');
    await userEvent.selectOptions(method(), 'Chèque');
    expect(day()).toHaveAccessibleDescription('');
  });

  it('is not spoken of while no day is written', async () => {
    await open(() => OPENED_ON_THE_6TH);
    paidOn('2026-10-05');
    await waitFor(() => expect(day()).toHaveAccessibleDescription(openedLater));

    paidOn('');
    expect(day()).toHaveAccessibleDescription('');
  });

  it('is not said to be out of the till when the till could not be read', async () => {
    await open(() => refuse(400));
    paidOn('2020-01-01');

    expect(day()).toHaveAccessibleDescription('');
    expect(method()).toHaveAccessibleDescription(inTill);
  });
});
