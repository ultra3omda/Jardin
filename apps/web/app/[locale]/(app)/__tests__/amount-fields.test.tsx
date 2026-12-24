/** « 1,450 » is more than a thousand dinars for an English reader, in every field for an amount. */
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { EmploymentContractForm } from '@/components/crud/employment-contract-form';
import { PayslipComponentForm } from '@/components/crud/payslip-component-form';
import type { Locale } from '@/i18n';
import { partPaid } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { openTill } from '@/lib/api/__tests__/fake-till';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { Invoice } from '@/lib/api/billing';
import type { OpenTill } from '@/lib/api/cash-register';
import type { FeeAssignment, FeeType } from '@/lib/api/fees';
import { MESSAGES } from '@/lib/test-utils/in-locale';
import {
  NOTHING_CHOSEN,
  type AssignFeeValues,
  type TypedAssignFee,
} from '@/lib/validation/fees.schemas';

import { CreateInvoiceModal } from '../billing/_components/create-invoice-modal';
import { RecordPaymentModal } from '../billing/_components/record-payment-modal';
import { AddMovementModal } from '../caisse/add-movement-modal';
import { CloseSessionModal } from '../caisse/close-session-modal';
import { OpenSessionModal } from '../caisse/open-session-modal';
import { CreateExpenseModal } from '../depenses/create-expense-modal';
import { ChangeAmountWindow } from '../frais/affectation/change-amount-window';
import { AmountFields } from '../frais/affectation/new/amount-fields';
import { FeeTypeWindow } from '../frais/types/create-fee-type-modal';

const nothing = () => undefined;
const balance = { amount: 2000, balance: 1850 };
const payment = <RecordPaymentModal invoice={partPaid(balance) as Invoice} onClose={nothing} />;
const assigned = { id: 'a1', totalAmount: 800, untrackedAdvance: 0, installments: [] };
const monthly = { id: 'f1', recurrence: 'MONTHLY', defaultAmount: 80 } as FeeType;

function GivenAmounts() {
  const form = useForm<TypedAssignFee, unknown, AssignFeeValues>({ defaultValues: NOTHING_CHOSEN });
  return <AmountFields form={form} fee={monthly} problemOf={nothing} />;
}

const FIELDS: [field: string, ui: ReactElement][] = [
  ['Amount', payment],
  ['Unit price of line 1', <CreateInvoiceModal key="invoice" onClose={nothing} />],
  ['Opening float', <OpenSessionModal key="opening" onClose={nothing} />],
  ['Amount', <AddMovementModal key="movement" tillId="till-1" onClose={nothing} />],
  [
    'Amount counted',
    <CloseSessionModal
      key="count"
      till={openTill() as OpenTill}
      onClosed={nothing}
      onClose={nothing}
    />,
  ],
  ['Amount', <CreateExpenseModal key="expense" onClose={nothing} />],
  [
    'Total amount',
    <ChangeAmountWindow
      key="total"
      assignment={assigned as unknown as FeeAssignment}
      onClose={nothing}
    />,
  ],
  ['Amount per month', <GivenAmounts key="given" />],
  ['Advance at registration', <GivenAmounts key="advance" />],
  ['Amount per month', <FeeTypeWindow key="fee" onClose={nothing} />],
  [
    'Basic salary (TND)',
    <EmploymentContractForm
      key="salary"
      employees={[]}
      submitLabel="Save"
      pending={false}
      onSubmit={nothing}
      onCancel={nothing}
    />,
  ],
  ['Amount (TND)', <PayslipComponentForm key="payslip" pending={false} onSubmit={nothing} />],
];

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  fakeSchoolApi({});
});
afterEach(closeSchool);

it.each(FIELDS)('« 1,450 » is said to be TND 1,450.000 under « %s »', async (name, ui) => {
  renderScreen(ui, 'en');
  const field = await screen.findByLabelText(name);
  await userEvent.clear(field);
  await userEvent.type(field, '1,450');

  expect(field).toHaveAccessibleDescription(/TND\s1,450\.000/);
});

it.each<[Locale, string, number]>([
  ['en', '1,450.500', 1450.5],
  ['es', '1.450', 1450],
  ['ar', '1.450,500', 1450.5],
  ['fr', '1 450,500', 1450.5],
])('a payment typed as amounts are written in %s, « %s », is sent in full', async (...typed) => {
  const [locale, text, amount] = typed;
  const sent: unknown[] = [];
  fakeSchoolApi({
    '/api/billing/invoices/inv-1': () => partPaid(balance),
    '/api/billing/invoices/inv-1/payments': (_url, init) => {
      sent.push(JSON.parse(String(init?.body)));
      return refuse(409, { code: 'DUPLICATE_PAYMENT' });
    },
  });
  const { baseElement } = renderScreen(payment, locale);
  const field = screen.getByLabelText(MESSAGES[locale].invoices.amount);
  await userEvent.clear(field);
  await userEvent.type(field, text);
  fireEvent.submit(baseElement.querySelector('form') as HTMLFormElement);

  await waitFor(() => expect(sent).toMatchObject([{ amount }]));
});
