import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { invoice, line, partPaid, payment, settled } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { useToastStore } from '@/lib/ui/use-toast';

import InvoicePage from '../page';

const ONE = '/api/billing/invoices/inv-1';

interface Sent {
  method: string;
  path: string;
  body?: unknown;
}

/**
 * Opens the page of an invoice. A write answers `then`, which is also what the page reads
 * afterwards. Returns the writes.
 */
function open(first: unknown = invoice(), then: unknown = first): Sent[] {
  const sent: Sent[] = [];
  const answer = (url: URL, init?: RequestInit) => {
    const { method = 'GET', body } = init ?? {};
    if (method !== 'GET') {
      sent.push({ method, path: url.pathname, body: body && JSON.parse(String(body)) });
    }
    return sent.length === 0 ? first : then;
  };
  fakeSchoolApi({ [ONE]: answer, [`${ONE}/payments/pay-1/reversal`]: answer });
  renderScreen(
    <>
      <InvoicePage params={{ id: 'inv-1' }} />
      <Toaster />
    </>,
  );
  return sent;
}

const title = () => screen.findByRole('heading', { level: 1, name: 'Facture 2026-000123' });
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const inWindow = () => within(screen.getByRole('dialog'));

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
  useToastStore.getState().clear();
});
afterEach(closeSchool);

describe('the page of an invoice', () => {
  it('shows for whom it is, what it is made of, and what is left to pay', async () => {
    open(
      partPaid({
        notes: 'Payable en deux fois',
        items: [
          line(),
          line({ id: 'line-2', label: 'Cantine', quantity: 3, unitPrice: 12.25, amount: 36.75 }),
        ],
      }),
    );
    await title();

    expect(document.body).toHaveTextContent('Yasmine Ben Ali');
    expect(document.body).toHaveTextContent('CP A');
    expect(document.body).toHaveTextContent('Payable en deux fois');
    const canteen = within(screen.getByRole('table', { name: 'Lignes de la facture' }))
      .getAllByRole('cell')
      .slice(-4)
      .map((cell) => cell.textContent?.replace(/\s/g, ' '));
    // The second and the third only stand on a wide screen: a phone reads them under the label.
    expect(canteen).toEqual(['Cantine3 × 12,250 TND', '3', '12,250 TND', '36,750 TND']);
    const amounts = screen.getByRole('group', { name: 'Montant' });
    expect(within(amounts).getByText(/^250,500\sTND$/)).toBeInTheDocument();
  });

  it('shows each payment, its method in words, and who recorded it', async () => {
    open(partPaid({ payments: [payment({ method: 'cheque', reference: '0001234' })] }));
    await title();

    const received = screen.getByRole('list', { name: 'Paiements reçus' });
    expect(received).toHaveTextContent('05/10/2026');
    expect(received).toHaveTextContent('Chèque');
    expect(received).toHaveTextContent('Numéro du chèque : 0001234');
    expect(received).toHaveTextContent('Enregistré par Nadia Trabelsi');
  });

  it('keeps the buttons of a payment with it, whatever the width of the screen', async () => {
    open(
      partPaid({
        payments: [payment(), payment({ id: 'pay-2', amount: 50, paidAt: '2026-10-20T09:30:00Z' })],
      }),
    );
    await title();

    const [, second] = within(screen.getByRole('list', { name: 'Paiements reçus' })).getAllByRole(
      'listitem',
    );
    expect(second).toHaveTextContent(/50,000\sTND/);
    for (const name of ['Télécharger le reçu : 20/10/2026', 'Annuler le paiement : 20/10/2026']) {
      expect(within(second).getByRole('button', { name })).toBeInTheDocument();
    }
  });

  it('says that some cash went into no till', async () => {
    open(partPaid({ payments: [payment({ isInTill: false })] }));
    await title();

    expect(screen.getByText('Ces espèces ne sont entrées dans aucune caisse.')).toBeInTheDocument();
  });

  it('says that there is no such invoice', async () => {
    open(refuse(404, { code: 'INVOICE_NOT_FOUND' }));

    expect(await screen.findByText('Facture introuvable')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir les factures' })).toHaveAttribute(
      'href',
      '/billing',
    );
  });

  it('says that it could not be loaded', async () => {
    open(refuse(503));

    expect(await screen.findByText('Impossible de charger la facture.')).toBeInTheDocument();
  });

  it('saves the PDF, or says that it did not', async () => {
    open();
    await title();
    await press('Télécharger le PDF');

    expect(await screen.findByText(/^Le PDF n'est pas téléchargé\./)).toBeInTheDocument();
  });
});

describe('changing an invoice', () => {
  it('is about its due date and its notes, and only sends what changed', async () => {
    const sent = open(invoice({ notes: 'Ancienne note' }));
    await title();
    await press('Modifier');

    expect(inWindow().queryByLabelText('Montant')).toBeNull();
    expect(inWindow().queryByLabelText('Statut')).toBeNull();
    expect(
      inWindow().getByText('Pour corriger un montant, annulez la facture et créez-en une autre.'),
    ).toBeInTheDocument();
    expect(inWindow().getByLabelText('Notes')).toHaveAccessibleDescription(
      'Les parents les lisent sur la facture.',
    );
    await userEvent.clear(inWindow().getByLabelText('Échéance'));
    await userEvent.type(inWindow().getByLabelText('Échéance'), '2026-11-15');
    await userEvent.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Facture enregistrée.')).toBeInTheDocument();
    expect(sent).toEqual([{ method: 'PATCH', path: ONE, body: { dueDate: '2026-11-15' } }]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('removes the notes when they are emptied', async () => {
    const sent = open(invoice({ notes: 'Ancienne note' }));
    await title();
    await press('Modifier');
    await userEvent.clear(inWindow().getByLabelText('Notes'));
    await userEvent.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(sent).toMatchObject([{ body: { notes: '' } }]));
  });
});

describe('cancelling an invoice', () => {
  const cancelled = invoice({ status: 'CANCELLED', balance: 0 });

  it('asks first, then says it is cancelled', async () => {
    const sent = open(invoice(), cancelled);
    await title();
    await press('Annuler la facture');
    expect(inWindow().getByText('Annuler la facture 2026-000123 ?')).toBeInTheDocument();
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

describe('an invoice written in French, on an Arabic page', () => {
  const openInArabic = (shown: unknown) => {
    fakeSchoolApi({ [ONE]: () => shown });
    renderScreen(<InvoicePage params={{ id: 'inv-1' }} />, 'ar');
    return screen.findByRole('heading', { level: 1 });
  };

  it('keeps the two halves of its number in order, and so does the number of a cheque', async () => {
    const heading = await openInArabic(
      partPaid({ payments: [payment({ method: 'cheque', reference: '12-0034' })] }),
    );
    expect(heading.textContent).toContain('\u20682026-000123\u2069');
    expect(document.body.textContent).toContain('\u206812-0034\u2069');
  });

  it('keeps the full stop of a note at its end', async () => {
    await openInArabic(
      partPaid({ notes: 'Payable en deux fois.', payments: [payment({ notes: 'Reçu à part.' })] }),
    );
    for (const note of ['Payable en deux fois.', 'Reçu à part.']) {
      expect(screen.getByText(note)).toHaveAttribute('dir', 'auto');
    }
  });
});

readsInArabic('the page of an invoice', {
  role: 'SCHOOL_ADMIN',
  page: () => <InvoicePage params={{ id: 'inv-1' }} />,
  routes: {
    [ONE]: () =>
      partPaid({
        studentName: 'ياسمين بن علي',
        className: 'السنة الأولى',
        title: 'معلوم أكتوبر',
        items: [line({ label: 'معاليم الدراسة' })],
        payments: [payment({ recordedByName: 'نادية الطرابلسي', isInTill: false })],
      }),
  },
});
