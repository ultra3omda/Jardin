/** A fee that something paid holds: the window that would take it back gives the way out. */
import { focusManager } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeSchool } from '@/lib/api/__tests__/fake-school-api';
import { refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import type { FeeInvoices } from '@/lib/api/fee-invoices';
import type { FeeAssignment } from '@/lib/api/fees';
import { useToastStore } from '@/lib/ui/use-toast';

import {
  ask,
  INVOICED,
  invoice,
  onInvoices,
  open,
  OWED,
  PAID_IN_PART,
  readings,
  said,
  saidIn,
  writes,
} from './assigned-fees';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const CANCEL = 'POST /api/billing/fee-assignments/a1/cancel';
const READ = 'GET /api/billing/fee-assignments/a1/invoices';
const TAKE_BACK = 'Retirer le frais';

/** The invoice 2026-000120: something was received on it. */
const paid = invoice(0, { canBeCancelled: false });
const PAID_100 = 'La famille a déjà payé 100,000 TND : ce frais ne peut plus être retiré.';

afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
  focusManager.setFocused(undefined);
});

interface Case {
  read: Partial<FeeInvoices>;
  /** Three instalments of 100 unless told otherwise. */
  owed?: FeeAssignment;
  sentence: string;
  links?: string[];
  /** Whether the amount can be lowered right away. */
  isLowered?: boolean;
}

const CASES: Record<string, Case> = {
  'invoices that nobody paid are left': {
    read: { invoices: [paid, invoice(1), invoice(2)], paidAmount: 100, lowestAmount: 100 },
    sentence: `${PAID_100} Pour ne rien demander de plus, annulez les factures non payées (2026-000121, 2026-000122), puis ramenez le montant à 100,000 TND.`,
    links: ['i1', 'i2'],
  },
  'one is left, with another fee on it': {
    read: {
      invoices: [paid, invoice(1)],
      otherFees: [{ feeName: 'Cantine', amount: 60 }],
      paidAmount: 100,
      lowestAmount: 100,
    },
    sentence: `${PAID_100} Pour ne rien demander de plus, annulez la facture non payée (2026-000121), puis ramenez le montant à 100,000 TND. Elle contient aussi Cantine (60,000 TND), qui restera à facturer de nouveau depuis « Impayés ».`,
    links: ['i1'],
  },
  'the paid invoice is only paid in part': {
    read: { invoices: [paid, invoice(1)], paidAmount: 40, lowestAmount: 100 },
    sentence:
      'La famille a déjà payé 40,000 TND : ce frais ne peut plus être retiré. Pour en demander le moins possible, annulez la facture non payée (2026-000121), puis ramenez le montant à 100,000 TND.',
    links: ['i1'],
  },
  'the rest is not invoiced': {
    read: { invoices: [paid], paidAmount: 100, lowestAmount: 100 },
    sentence: `${PAID_100} Pour ne rien demander de plus, ramenez le montant à 100,000 TND.`,
    isLowered: true,
  },
  'the rest is not invoiced, and the invoice is paid in part': {
    read: { invoices: [paid], paidAmount: 40, lowestAmount: 100 },
    sentence:
      'La famille a déjà payé 40,000 TND : ce frais ne peut plus être retiré. Pour en demander le moins possible, ramenez le montant à 100,000 TND.',
    isLowered: true,
  },
  'everything is paid': {
    read: { invoices: [paid], paidAmount: 300, lowestAmount: 300 },
    sentence:
      'La famille a déjà payé 300,000 TND : ce frais ne peut plus être retiré. Son montant ne peut pas baisser non plus. Si un paiement a été enregistré par erreur, annulez-le depuis la facture 2026-000120.',
    links: ['i0'],
  },
  'the payment on its invoice was for another fee': {
    read: { invoices: [paid], lowestAmount: 300 },
    sentence:
      'La facture 2026-000120 a déjà reçu un paiement : ce frais ne peut plus être retiré. Son montant ne peut pas baisser non plus. Si un paiement a été enregistré par erreur, annulez-le depuis la facture 2026-000120.',
    links: ['i0', 'i0'],
  },
  'it was marked as paid without any invoice': {
    owed: { ...OWED, status: 'PAID', paidAmount: 300, balance: 0 },
    read: { invoices: [], paidAmount: 300, lowestAmount: 300 },
    sentence:
      'La famille a déjà payé 300,000 TND : ce frais ne peut plus être retiré. Son montant ne peut pas baisser non plus.',
  },
};

describe('A fee that a payment holds', () => {
  it.each(Object.entries(CASES))('stays, and the way out is given: %s', async (_what, each) => {
    const { read, owed = PAID_IN_PART, sentence, links = [], isLowered = false } = each;
    const { user, sent } = open(() => [owed], { [READ]: () => onInvoices(read) });
    const dialog = await ask(user, TAKE_BACK);

    await waitFor(() => expect(saidIn(dialog)).toBe(sentence));
    // In another tab: the window still says what comes next.
    const found = dialog.queryAllByRole('link');
    expect(found.map((link) => link.getAttribute('href'))).toEqual(
      links.map((id) => `/billing/${id}`),
    );
    for (const link of found) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAccessibleName(/^2026-00012\d ?\(nouvel onglet\)$/);
    }
    expect(dialog.getAllByRole('button').map(({ textContent }) => textContent)).toEqual([
      'Fermer',
      ...(isLowered ? ['Modifier le montant'] : []),
    ]);
    expect(writes(sent)).toEqual([]);
  });

  it('leads to its amount, with the list read again', async () => {
    const { user, sent } = open(() => [PAID_IN_PART], {
      [READ]: () => onInvoices({ invoices: [paid], paidAmount: 40, lowestAmount: 100 }),
    });
    const dialog = await ask(user, TAKE_BACK);
    const before = readings(sent);

    await user.click(await dialog.findByRole('button', { name: 'Modifier le montant' }));

    expect(await screen.findByLabelText(/^Montant total/)).toBeInTheDocument();
    // Its invoices may have been cancelled in another tab a moment ago.
    await waitFor(() => expect(readings(sent)).toBe(before + 1));
  });

  it('is followed step by step, as its invoices are cancelled in another tab', async () => {
    let invoices = [paid, invoice(1)];
    const { user } = open(() => [PAID_IN_PART], {
      [READ]: () => onInvoices({ invoices, paidAmount: 100, lowestAmount: 100 }),
    });
    const dialog = await ask(user, TAKE_BACK);
    await waitFor(() => expect(saidIn(dialog)).toMatch(/annulez la facture non payée/));

    act(() => focusManager.setFocused(false));
    invoices = [paid];
    act(() => focusManager.setFocused(true));

    expect(await dialog.findByRole('button', { name: 'Modifier le montant' })).toBeEnabled();
    expect(saidIn(dialog)).not.toMatch(/annulez/);
  });

  it('says so when the payment comes while the question is asked', async () => {
    let known = onInvoices({ invoices: [invoice(0)] });
    const { user } = open(() => [INVOICED], {
      [READ]: () => known,
      [CANCEL]: () => {
        known = onInvoices({ invoices: [paid], paidAmount: 100, lowestAmount: 100 });
        return refuseWith(409, 'FEE_ASSIGNMENT_PAID', { paidAmount: 100 });
      },
    });
    const dialog = await ask(user, TAKE_BACK);
    await user.click(await dialog.findByRole('button', { name: /^Annuler la facture/ }));

    await waitFor(() => expect(saidIn(dialog)).toMatch(/^La famille a déjà payé 100,000 TND/));
    // Once: the window itself says why, and no longer offers what was refused.
    expect(dialog.queryByRole('alert')).toBeNull();
    expect(dialog.queryByRole('button', { name: /retirer le frais$/ })).toBeNull();
    expect(said()).toEqual([]);
  });
});
