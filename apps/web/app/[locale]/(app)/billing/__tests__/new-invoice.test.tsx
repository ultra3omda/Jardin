import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { invoice } from '@/lib/api/__tests__/fake-invoices';
import {
  closeSchool,
  fakeSchoolApi,
  pupil,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { useToastStore } from '@/lib/ui/use-toast';

import { CreateInvoiceModal } from '../_components/create-invoice-modal';

/** Past midnight in Tunis: the 7th at the school, the 6th for the server. */
const NOW = new Date('2026-10-06T23:30:00.000Z');

const onClose = vi.fn();

/** Opens the form; returns what is sent to the API. */
function open(answer: () => unknown = () => invoice({ id: 'inv-9', number: '2026-000124' })) {
  const sent: Record<string, unknown>[] = [];
  fakeSchoolApi({
    '/api/students/directory': () => ({ items: [pupil('s1', 'Yasmine', 'Ben Ali')], total: 1 }),
    '/api/billing/invoices': (_url, init) => {
      sent.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return answer();
    },
  });
  renderScreen(
    <>
      <CreateInvoiceModal onClose={onClose} />
      <Toaster />
    </>,
  );
  return sent;
}

const field = (label: string) => screen.getByLabelText(label);
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

async function fillLine(number: number, label: string, price: string, quantity?: string) {
  if (label) await userEvent.type(field(`Libellé de la ligne ${number}`), label);
  if (price) await userEvent.type(field(`Prix unitaire de la ligne ${number}`), price);
  if (quantity === undefined) return;
  const count = field(`Quantité de la ligne ${number}`);
  await userEvent.clear(count);
  await userEvent.type(count, quantity);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  signIn('SCHOOL_ADMIN');
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
  onClose.mockClear();
  useToastStore.getState().clear();
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('a new invoice', () => {
  it('is sent with the lines that make the total on screen', async () => {
    const sent = open();
    await userEvent.type(field('Titre'), 'Scolarité d’octobre');
    await fillLine(1, 'Frais de scolarité', '175,250', '2');
    await press('Ajouter une ligne');
    await fillLine(2, 'Fournitures', '10.5');

    expect(screen.getByText(/^361,000\sTND$/)).toBeInTheDocument();
    await press('Créer la facture');

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({
      title: 'Scolarité d’octobre',
      dueDate: '2026-11-06',
      items: [
        { label: 'Frais de scolarité', quantity: 2, unitPrice: 175.25 },
        { label: 'Fournitures', quantity: 1, unitPrice: 10.5 },
      ],
    });
  });

  it('forgets a line that is taken out, and keeps the others as they were typed', async () => {
    const sent = open();
    await userEvent.type(field('Titre'), 'Octobre');
    await fillLine(1, 'Erreur', '99');
    await press('Ajouter une ligne');
    await fillLine(2, 'Frais', '10.5', '3');

    await press('Retirer la ligne 1');

    expect(screen.queryByRole('button', { name: /^Retirer la ligne/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Ajouter une ligne' })).toHaveFocus();
    expect(screen.getByText(/^31,500\sTND$/)).toBeInTheDocument();
    await press('Créer la facture');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.items).toEqual([{ label: 'Frais', quantity: 3, unitPrice: 10.5 }]);
  });

  it('is announced by its number, and the window closes', async () => {
    open();
    await userEvent.type(field('Titre'), 'Octobre');
    await fillLine(1, 'Frais', '10');
    await press('Créer la facture');

    expect(await screen.findByText('Facture 2026-000124 créée.')).toBeInTheDocument();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('is for the pupil that was chosen', async () => {
    const sent = open();
    await userEvent.type(field('Titre'), 'Octobre');
    await fillLine(1, 'Frais', '10');
    await userEvent.click(field('Élève'));
    await userEvent.type(await screen.findByRole('combobox', { name: /rechercher/i }), 'yas');
    await userEvent.click(await screen.findByRole('option', { name: /Yasmine/ }));
    await press('Créer la facture');

    await waitFor(() => expect(sent).toMatchObject([{ studentId: 's1' }]));
  });

  it('says that the parents read its notes', () => {
    open();

    expect(screen.getByLabelText('Notes')).toHaveAccessibleDescription(
      'Les parents les lisent sur la facture.',
    );
  });

  it('asks no currency: a school bills in dinars', () => {
    open();

    expect(screen.queryByLabelText(/devise/i)).toBeNull();
  });

  it('leaves out a line that nobody filled', async () => {
    const sent = open();
    await userEvent.type(field('Titre'), 'Octobre');
    await fillLine(1, 'Frais', '10');
    await press('Ajouter une ligne');
    await press('Créer la facture');

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.items).toHaveLength(1);
  });

  it('reads a quantity in Arabic digits', async () => {
    const sent = open();
    await userEvent.type(field('Titre'), 'Octobre');
    await fillLine(1, 'Frais', '١٠٫٥', '٣');
    await press('Créer la facture');

    await waitFor(() =>
      expect(sent).toMatchObject([{ items: [{ quantity: 3, unitPrice: 10.5 }] }]),
    );
  });

  it('is created once when the button is pressed twice', async () => {
    const sent = open();
    await userEvent.type(field('Titre'), 'Octobre');
    await fillLine(1, 'Frais', '10');
    await userEvent.dblClick(screen.getByRole('button', { name: 'Créer la facture' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent).toHaveLength(1);
  });
});

describe('an invoice that cannot be created', () => {
  it.each([
    ['a price without a label', '', '80', 'Libellé de la ligne 2'],
    ['a label without a price', 'Cantine', '', 'Prix unitaire de la ligne 2'],
  ])('has %s, and that line says so', async (_case, label, price, missing) => {
    const sent = open();
    await userEvent.type(field('Titre'), 'Octobre');
    await fillLine(1, 'Frais', '10');
    await press('Ajouter une ligne');
    await fillLine(2, label, price);
    await press('Créer la facture');

    await waitFor(() => expect(field(missing)).toHaveAttribute('aria-invalid', 'true'));
    expect(field('Libellé de la ligne 1')).toHaveAttribute('aria-invalid', 'false');
    expect(sent).toEqual([]);
  });

  it('has no line at all', async () => {
    const sent = open();
    await userEvent.type(field('Titre'), 'Octobre');
    await press('Créer la facture');

    await waitFor(() =>
      expect(field('Libellé de la ligne 1')).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(field('Prix unitaire de la ligne 1')).toHaveAttribute('aria-invalid', 'true');
    expect(sent).toEqual([]);
  });

  it('has a quantity that is not whole', async () => {
    const sent = open();
    await userEvent.type(field('Titre'), 'Octobre');
    await fillLine(1, 'Frais', '10', '1,5');
    await press('Créer la facture');

    expect(await screen.findByText('Écrivez un nombre entier.')).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('is refused, and the window says why without losing what was typed', async () => {
    open(() => refuse(400, { code: 'INVOICE_AMOUNT_TOO_HIGH' }));
    await userEvent.type(field('Titre'), 'Octobre');
    await fillLine(1, 'Frais', '10');
    await press('Créer la facture');

    expect(await screen.findByText("La facture n'est pas créée.")).toBeInTheDocument();
    expect(field('Titre')).toHaveValue('Octobre');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('may be created or not when the connection is lost, and the window says so', async () => {
    open(() => {
      throw new TypeError('Failed to fetch');
    });
    await userEvent.type(field('Titre'), 'Octobre');
    await fillLine(1, 'Frais', '10');
    await press('Créer la facture');

    expect(
      await screen.findByText(/^Nous ne savons pas si la facture est créée\./),
    ).toBeInTheDocument();
  });
});

readsInArabic('a new invoice', {
  role: 'SCHOOL_ADMIN',
  page: () => <CreateInvoiceModal onClose={() => undefined} />,
  routes: { '/api/students/directory': () => ({ items: [], total: 0 }) },
  open: async (user) => {
    await user.click(document.querySelector('button[type="submit"]')!);
    await waitFor(() => expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull());
  },
});
