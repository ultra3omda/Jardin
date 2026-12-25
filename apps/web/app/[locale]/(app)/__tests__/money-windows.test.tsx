/**
 * Closed while its request is on its way, a window about money would leave no trace of it: no
 * message, or one that closes the next window with what was typed in it.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clientSources } from '@/lib/api/__tests__/client-sources';
import { invoice, partPaid, payment } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { expense, openTill, supplier } from '@/lib/api/__tests__/fake-till';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { Invoice, InvoicePayment } from '@/lib/api/billing';
import type { Expense, OpenTill, Supplier } from '@/lib/api/cash-register';
import type { FeeAssignment, FeeType, UnpaidInstalment } from '@/lib/api/fees';

import { CancelInvoiceModal } from '../billing/_components/cancel-invoice-modal';
import { CreateInvoiceModal } from '../billing/_components/create-invoice-modal';
import { EditInvoiceModal } from '../billing/_components/edit-invoice-modal';
import { RecordPaymentModal } from '../billing/_components/record-payment-modal';
import { UndoPaymentModal } from '../billing/_components/undo-payment-modal';
import { AddMovementModal } from '../caisse/add-movement-modal';
import { CloseSessionModal } from '../caisse/close-session-modal';
import { OpenSessionModal } from '../caisse/open-session-modal';
import { CreateExpenseModal } from '../depenses/create-expense-modal';
import { EditExpenseModal } from '../depenses/edit-expense-modal';
import { SupplierModal } from '../fournisseurs/create-supplier-modal';
import { ChangeAmountWindow } from '../frais/affectation/change-amount-window';
import { TakeBackDialog } from '../frais/affectation/take-back-dialog';
import { InvoiceQuestion, RemindQuestion } from '../frais/impayes/unpaid-questions';
import { FeeTypeWindow } from '../frais/types/create-fee-type-modal';
import { RemoveFeeWindow } from '../frais/types/remove-fee-window';

const nothing = () => undefined;
const owed = {
  id: 'a1',
  studentName: 'Lina Ben Ali',
  feeName: 'Scolarité',
  schoolYear: '2026-2027',
  totalAmount: 300,
  paidAmount: 0,
  untrackedAdvance: 0,
  installments: [],
} as unknown as FeeAssignment;
const fee = {
  id: 'f1',
  name: 'Scolarité',
  recurrence: 'MONTHLY',
  category: 'STANDARD',
  defaultAmount: 80,
  schoolYear: '2026-2027',
  active: true,
  assignedCount: 0,
} as FeeType;
const late = [
  { installmentId: 'e1', studentId: 's1', dueDate: '2026-10-05T00:00:00.000Z', amount: 80 },
] as UnpaidInstalment[];

interface MoneyWindow {
  /** Where it is written, under `app/[locale]/(app)`. */
  file: string;
  window: (onClose: () => void) => ReactElement;
  /** What is typed before it can be sent, by the name of the field. */
  typed?: Record<string, string>;
  send: string;
  sent: string;
}

const WINDOWS: MoneyWindow[] = [
  {
    file: 'billing/_components/create-invoice-modal.tsx',
    window: (onClose) => <CreateInvoiceModal onClose={onClose} />,
    typed: {
      Titre: 'Scolarité',
      'Libellé de la ligne 1': 'Octobre',
      'Prix unitaire de la ligne 1': '350,5',
    },
    send: 'Créer la facture',
    sent: 'POST /api/billing/invoices',
  },
  {
    file: 'billing/_components/edit-invoice-modal.tsx',
    window: (onClose) => <EditInvoiceModal invoice={invoice() as Invoice} onClose={onClose} />,
    typed: { Notes: 'Payable en deux fois' },
    send: 'Enregistrer',
    sent: 'PATCH /api/billing/invoices/inv-1',
  },
  {
    file: 'billing/_components/record-payment-modal.tsx',
    window: (onClose) => <RecordPaymentModal invoice={partPaid() as Invoice} onClose={onClose} />,
    send: 'Encaisser',
    sent: 'POST /api/billing/invoices/inv-1/payments',
  },
  {
    file: 'billing/_components/undo-payment-modal.tsx',
    window: (onClose) => (
      <UndoPaymentModal
        invoice={partPaid() as Invoice}
        payment={payment() as InvoicePayment}
        onClose={onClose}
      />
    ),
    typed: { Motif: 'Saisi sur la mauvaise facture' },
    send: 'Annuler le paiement',
    sent: 'POST /api/billing/invoices/inv-1/payments/pay-1/reversal',
  },
  {
    // The question that deletes an expense or a supplier too: `QuestionModal`.
    file: 'billing/_components/cancel-invoice-modal.tsx',
    window: (onClose) => <CancelInvoiceModal invoice={invoice() as Invoice} onClose={onClose} />,
    send: 'Annuler la facture',
    sent: 'DELETE /api/billing/invoices/inv-1',
  },
  {
    file: 'caisse/open-session-modal.tsx',
    window: (onClose) => <OpenSessionModal onClose={onClose} />,
    typed: { "Fonds d'ouverture": '50' },
    send: 'Ouvrir la caisse',
    sent: 'POST /api/cash-register/open',
  },
  {
    file: 'caisse/add-movement-modal.tsx',
    window: (onClose) => <AddMovementModal tillId="till-1" onClose={onClose} />,
    typed: { Montant: '12,750', Libellé: 'Craies' },
    send: 'Ajouter le mouvement',
    sent: 'POST /api/cash-register/till-1/movements',
  },
  {
    file: 'caisse/close-session-modal.tsx',
    window: (onClose) => (
      <CloseSessionModal till={openTill() as OpenTill} onClosed={nothing} onClose={onClose} />
    ),
    typed: { 'Montant compté': '124,5' },
    send: 'Clôturer la caisse',
    sent: 'POST /api/cash-register/till-1/close',
  },
  {
    file: 'depenses/create-expense-modal.tsx',
    window: (onClose) => <CreateExpenseModal onClose={onClose} />,
    typed: { Catégorie: 'Fournitures', Montant: '42,75' },
    send: 'Enregistrer la dépense',
    sent: 'POST /api/expenses',
  },
  {
    file: 'depenses/edit-expense-modal.tsx',
    window: (onClose) => (
      <EditExpenseModal expense={expense() as Expense} mayDelete onClose={onClose} />
    ),
    typed: { Référence: 'BC-12' },
    send: 'Enregistrer',
    sent: 'PATCH /api/expenses/exp-1',
  },
  {
    file: 'fournisseurs/create-supplier-modal.tsx',
    window: (onClose) => <SupplierModal supplier={supplier() as Supplier} onClose={onClose} />,
    typed: { Notes: 'Livre le mardi' },
    send: 'Enregistrer',
    sent: 'PATCH /api/suppliers/sup-1',
  },
  {
    file: 'frais/affectation/change-amount-window.tsx',
    window: (onClose) => <ChangeAmountWindow assignment={owed} onClose={onClose} />,
    typed: { 'Montant total': '250' },
    send: 'Enregistrer',
    sent: 'PATCH /api/billing/fee-assignments/a1',
  },
  {
    file: 'frais/affectation/take-back-dialog.tsx',
    window: (onClose) => (
      <TakeBackDialog
        assignment={owed}
        onChangeInstead={nothing}
        onTakenBack={nothing}
        onClose={onClose}
      />
    ),
    send: 'Retirer le frais',
    sent: 'POST /api/billing/fee-assignments/a1/cancel',
  },
  {
    file: 'frais/impayes/unpaid-questions.tsx',
    window: (onClose) => <InvoiceQuestion instalments={late} onDone={nothing} onClose={onClose} />,
    send: 'Facturer',
    sent: 'POST /api/billing/unpaid/invoice',
  },
  {
    file: 'frais/impayes/unpaid-questions.tsx',
    window: (onClose) => <RemindQuestion instalments={late} onDone={nothing} onClose={onClose} />,
    send: 'Relancer les parents',
    sent: 'POST /api/billing/unpaid/remind',
  },
  {
    file: 'frais/types/create-fee-type-modal.tsx',
    window: (onClose) => <FeeTypeWindow onClose={onClose} />,
    typed: { Nom: 'Cantine', 'Montant par mois': '45,5' },
    send: 'Créer le frais',
    sent: 'POST /api/billing/fee-types',
  },
  {
    file: 'frais/types/remove-fee-window.tsx',
    window: (onClose) => <RemoveFeeWindow fee={fee} onClose={onClose} />,
    send: 'Supprimer',
    sent: 'DELETE /api/billing/fee-types/f1',
  },
];

/** These only show something: they send nothing. */
const ONLY_SHOWN = ['caisse/till-closed.tsx'];

const CLOSES = /^(Annuler|Retour|Fermer la fenêtre)$/;
const waysOut = () =>
  within(screen.getByRole('dialog'))
    .getAllByRole('button')
    .filter(({ textContent, ariaLabel }) => CLOSES.test(ariaLabel ?? textContent ?? ''));

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

const named = WINDOWS.map((each) => [each.file, each.send, each] as const);

describe.each(named)('%s: %s', (_file, _send, { window, typed = {}, send, sent }) => {
  it('stays open until the server has answered', async () => {
    let answer: (refusal: unknown) => void = nothing;
    const requests = fakeSchoolRoutes({
      'GET /api/billing/invoices/inv-1': () => partPaid(),
      'GET /api/suppliers': () => [supplier()],
      [sent]: () => new Promise((resolve) => (answer = resolve)),
    });
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderScreen(window(onClose));

    for (const [name, text] of Object.entries(typed)) {
      const field = screen.getByLabelText(name);
      await user.clear(field);
      await user.type(field, text);
    }
    await user.click(screen.getByRole('button', { name: send }));
    await waitFor(() =>
      expect(requests.map(({ method, path }) => `${method} ${path}`)).toContain(sent),
    );
    expect(waysOut()).not.toEqual([]);
    for (const button of waysOut()) expect(button).toBeDisabled();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();

    answer(refuseWith(409, 'REFUSED'));
    await waitFor(() => waysOut().forEach((button) => expect(button).toBeEnabled()));
    await user.click(waysOut().at(-1)!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

it('knows every window about money', () => {
  const money = /^app\/\[locale\]\/\(app\)\/((?:billing|caisse|depenses|fournisseurs|frais)\/.*)/;
  const found = clientSources.flatMap(({ path, code }) =>
    /<(Modal|ConfirmDialog|CrudModal|dialog)\b/.test(code) ? (money.exec(path)?.[1] ?? []) : [],
  );
  const known = new Set([...WINDOWS.map(({ file }) => file), ...ONLY_SHOWN]);

  expect(found.length).toBeGreaterThan(10);
  expect(found.filter((file) => !known.has(file))).toEqual([]);
});
