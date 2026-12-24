import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { invoice, line, partPaid, payment, settled } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, fakeSchoolApi, refuse } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import InvoicePage from '../page';
import { ONE, inWindow, open, press, signDirectorIn, title } from './open-invoice';

beforeEach(signDirectorIn);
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

describe('coming from the unpaid instalments', () => {
  const RECEIVE = { name: 'Encaisser un paiement' };

  function comeToPay(found: unknown) {
    fakeSchoolApi({ [ONE]: () => found });
    renderScreen(<InvoicePage params={{ id: 'inv-1' }} searchParams={{ receive: '1' }} />);
  }

  it('opens on the payment', async () => {
    comeToPay(partPaid());

    expect(await screen.findByRole('dialog', RECEIVE)).toBeVisible();
  });

  it('says what was received, although the page behind already knows of it', async () => {
    let stored = partPaid();
    const received = payment({ id: 'pay-2', amount: 250.5, isInTill: false });
    fakeSchoolApi({
      [ONE]: () => stored,
      [`${ONE}/payments`]: () => (stored = settled({ payments: [payment(), received] })),
    });
    renderScreen(<InvoicePage params={{ id: 'inv-1' }} searchParams={{ receive: '1' }} />);
    await screen.findByRole('dialog', RECEIVE);
    await userEvent.click(inWindow().getByRole('button', { name: 'Encaisser' }));

    expect(
      await inWindow().findByText(/^250,500\sTND reçus pour la facture 2026-000123\.$/),
    ).toBeInTheDocument();
    expect(inWindow().getByText(/^Aucune caisse n'est ouverte/)).toBeInTheDocument();
    expect(inWindow().getByRole('button', { name: 'Télécharger le reçu' })).toBeInTheDocument();
  });

  it('shows the invoice alone when it was settled in the meantime', async () => {
    comeToPay(settled());
    await title();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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

  it('does not put back the notes that a colleague changed while the window was open', async () => {
    let stored = invoice({ notes: 'Ancienne note' });
    const sent: unknown[] = [];
    fakeSchoolApi({
      [ONE]: (_url, init) => {
        if (init?.method === 'PATCH') sent.push(JSON.parse(String(init.body)));
        return stored;
      },
    });
    renderScreen(<InvoicePage params={{ id: 'inv-1' }} />);
    await title();
    await press('Modifier');

    stored = invoice({ notes: 'Note de la comptable' });
    act(() => void window.dispatchEvent(new Event('visibilitychange')));
    expect(await screen.findByText('Note de la comptable')).toBeInTheDocument();
    await userEvent.clear(inWindow().getByLabelText('Échéance'));
    await userEvent.type(inWindow().getByLabelText('Échéance'), '2026-11-15');
    await userEvent.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(sent).toEqual([{ dueDate: '2026-11-15' }]));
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
