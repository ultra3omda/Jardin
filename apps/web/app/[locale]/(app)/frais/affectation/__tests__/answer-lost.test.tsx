/** What the page says when nobody knows whether a correction is made, and how one goes on. */
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeSchool } from '@/lib/api/__tests__/fake-school-api';
import { refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import type { FeeAssignment } from '@/lib/api/fees';
import { useToastStore } from '@/lib/ui/use-toast';

import { ask, INVOICED, onInvoices, open, OWED, readings, said, writes } from './assigned-fees';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const FEE = '/api/billing/fee-assignments/a1';
const CANCEL = `POST ${FEE}/cancel`;
const CHANGE = `PATCH ${FEE}`;
const READ = `GET ${FEE}/invoices`;
const TAKEN = { invoices: 1, leftToInvoice: 0, lateToInvoice: 0 };

/** The first answer is lost on the way, whatever became of the request. */
function lostOnce(answer: () => unknown, isDone = () => undefined) {
  let tries = 0;
  return () => {
    tries += 1;
    if (tries > 1) return answer();
    isDone();
    throw new TypeError('Failed to fetch');
  };
}

afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
});

describe('Taking a fee back, when the answer is lost', () => {
  const UNKNOWN =
    'Nous ne savons pas si le frais est retiré. Regardez la liste avant de recommencer.';

  it('says that nobody knows, reads the list again, and can be done again', async () => {
    const { user, sent } = open(() => [INVOICED], {
      [READ]: () => onInvoices(),
      [CANCEL]: lostOnce(() => TAKEN),
    });
    const dialog = await ask(user, 'Retirer le frais');
    const before = readings(sent);
    const confirm = await dialog.findByRole('button', { name: /retirer le frais$/ });
    await user.click(confirm);

    expect(await dialog.findByRole('alert')).toHaveTextContent(UNKNOWN);
    // It may well be.
    expect(dialog.queryByText(/n'est pas retiré/)).toBeNull();
    await waitFor(() => expect(readings(sent)).toBe(before + 1));

    await user.click(confirm);
    await waitFor(() => expect(said()).toEqual(['Frais retiré. Une facture annulée.']));
    expect(writes(sent)).toEqual([CANCEL, CANCEL]);
  });

  it('still says so when it was done, and no line is left in the list', async () => {
    let owed: FeeAssignment[] = [OWED];
    const { user } = open(() => owed, {
      [CANCEL]: lostOnce(
        () => TAKEN,
        () => void (owed = []),
      ),
    });
    const dialog = await ask(user, 'Retirer le frais');
    await user.click(dialog.getByRole('button', { name: 'Retirer le frais' }));

    expect(await screen.findByText('Aucun frais affecté')).toBeInTheDocument();
    expect(dialog.getByRole('alert')).toHaveTextContent(UNKNOWN);
  });

  it('says why when the API refused: nothing is done then', async () => {
    let tries = 0;
    const { user, sent } = open(() => [INVOICED], {
      [READ]: () => onInvoices(),
      [CANCEL]: () => {
        tries += 1;
        return tries === 1 ? refuseWith(503, 'SCHOOL_BUSY', 'Occupé.') : TAKEN;
      },
    });
    const dialog = await ask(user, 'Retirer le frais');
    const confirm = await dialog.findByRole('button', { name: /retirer le frais$/ });
    await user.click(confirm);

    expect(await dialog.findByRole('alert')).toHaveTextContent(/^Le frais n'est pas retiré\. ./);
    await user.click(confirm);

    await waitFor(() => expect(said()).toEqual(['Frais retiré. Une facture annulée.']));
    // Asked again as a whole: the invoice never goes without the fee.
    expect(sent.filter(({ method }) => method === 'POST').map(({ body }) => body)).toEqual([
      { withInvoices: true },
      { withInvoices: true },
    ]);
  });
});

describe('Another amount, when the answer is lost', () => {
  it('says that nobody knows, reads the list again, and can be saved again', async () => {
    let owed = OWED;
    const less: FeeAssignment = { ...OWED, totalAmount: 240, balance: 240 };
    const { user, sent } = open(() => [owed], {
      [CHANGE]: lostOnce(
        () => less,
        () => void (owed = less),
      ),
    });
    const dialog = await ask(user, 'Modifier le montant');
    const before = readings(sent);
    const total = dialog.getByLabelText(/^Montant total/);
    await user.clear(total);
    await user.type(total, '240');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Nous ne savons pas si le montant est modifié. Regardez la liste avant de recommencer.',
    );
    expect(dialog.queryByText(/n'est pas modifié/)).toBeNull();
    await waitFor(() => expect(readings(sent)).toBe(before + 1));

    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(said()).toEqual(['Montant modifié.']));
    expect(writes(sent)).toEqual([CHANGE, CHANGE]);
  });
});
