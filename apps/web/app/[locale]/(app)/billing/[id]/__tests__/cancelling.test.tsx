import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { invoice, partPaid, settled } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, refuse } from '@/lib/api/__tests__/fake-school-api';

import { ONE, inWindow, open, press, signDirectorIn, title } from './open-invoice';

beforeEach(signDirectorIn);
afterEach(closeSchool);

describe('cancelling an invoice', () => {
  const cancelled = invoice({ status: 'CANCELLED', balance: 0 });

  it('asks first, then says it is cancelled', async () => {
    const sent = open(invoice(), cancelled);
    await title();
    await press('Annuler la facture');
    expect(inWindow().getByText('Annuler la facture 2026-000123 ?')).toBeInTheDocument();
    // True as well when no parent has an account, or when it comes from no fee.
    expect(
      inWindow().getByText(
        "Elle ne comptera plus dans les totaux et ne pourra pas être rétablie. Les parents qui ont un compte le lisent dans leurs notifications. Si elle vient d'un frais affecté, il reste dû : vous pourrez le facturer de nouveau depuis « Impayés ».",
      ),
    ).toBeInTheDocument();
    expect(sent).toEqual([]);

    await userEvent.click(inWindow().getByRole('button', { name: 'Annuler la facture' }));

    expect(await screen.findByText('Facture annulée.')).toBeInTheDocument();
    expect(sent).toMatchObject([{ method: 'DELETE', path: ONE }]);
    expect(
      await screen.findByText("Cette facture est annulée : il n'y a rien à payer."),
    ).toBeInTheDocument();
  });

  it('waits until its payments are cancelled', async () => {
    open(partPaid());
    await title();

    expect(screen.getByRole('button', { name: 'Annuler la facture' })).toBeDisabled();
    expect(
      screen.getByText("Pour annuler cette facture, annulez d'abord ses paiements."),
    ).toBeInTheDocument();
  });

  it('is said to have failed, and the question stays', async () => {
    open(invoice(), refuse(409, { code: 'INVOICE_HAS_PAYMENTS' }));
    await title();
    await press('Annuler la facture');
    await userEvent.click(inWindow().getByRole('button', { name: 'Annuler la facture' }));

    expect(await screen.findByText("La facture n'est pas annulée.")).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('leaves nothing more to do with it', async () => {
    open(cancelled);
    await title();

    for (const name of ['Encaisser un paiement', 'Modifier', 'Annuler la facture']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(screen.getByRole('button', { name: 'Télécharger le PDF' })).toBeInTheDocument();
  });
});

describe('cancelling a payment', () => {
  const undo = /^Annuler le paiement/;

  it('needs a reason, then gives the amount back to pay', async () => {
    const sent = open(settled(), invoice());
    await title();
    await userEvent.click(screen.getByRole('button', { name: undo }));
    const confirm = inWindow().getByRole('button', { name: 'Annuler le paiement' });
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(inWindow().getByLabelText('Motif')).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(sent).toEqual([]);

    await userEvent.type(inWindow().getByLabelText('Motif'), 'Mauvaise facture');
    await userEvent.click(confirm);

    expect(await screen.findByText('Paiement annulé.')).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: 'POST',
        path: `${ONE}/payments/pay-1/reversal`,
        body: { reason: 'Mauvaise facture' },
      },
    ]);
    expect(
      await screen.findByText('Aucun paiement enregistré pour le moment.'),
    ).toBeInTheDocument();
  });

  it('says that the cash leaves the till', async () => {
    open(settled());
    await title();
    await userEvent.click(screen.getByRole('button', { name: undo }));

    expect(inWindow().getByText(/les espèces sortent de la caisse\.$/)).toBeInTheDocument();
  });

  it('is refused while no till can give the cash back, and the window says so', async () => {
    open(settled(), refuse(409, { code: 'NO_OPEN_TILL' }));
    await title();
    await userEvent.click(screen.getByRole('button', { name: undo }));
    await userEvent.type(inWindow().getByLabelText('Motif'), 'Mauvaise facture');
    await userEvent.click(inWindow().getByRole('button', { name: 'Annuler le paiement' }));

    expect(await inWindow().findByText("Le paiement n'est pas annulé.")).toBeInTheDocument();
    expect(inWindow().getByLabelText('Motif')).toHaveValue('Mauvaise facture');
  });
});
