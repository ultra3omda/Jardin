import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { expense, expenses, supplier } from '@/lib/api/__tests__/fake-till';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { useToastStore } from '@/lib/ui/use-toast';
import { named } from '@/lib/test-utils/row-menu';

import ExpensesPage from '../page';

const EXPENSES = '/api/expenses';
/** Past midnight in Tunis: the 7th at the school, the 6th for the server. */
const NOW = new Date('2026-10-06T23:30:00.000Z');

interface Sent {
  method: string;
  path: string;
  body?: unknown;
}

/** Opens the page on these expenses. A write answers `then`. Returns the writes and the reads. */
function open(list: unknown = expenses([expense()]), then: () => unknown = () => expense()) {
  const sent: Sent[] = [];
  const answer = (url: URL, init?: RequestInit) => {
    const { method = 'GET', body } = init ?? {};
    if (method === 'GET') return list;
    sent.push({ method, path: url.pathname, ...(body && { body: JSON.parse(String(body)) }) });
    return then();
  };
  const requested = fakeSchoolApi({
    [EXPENSES]: answer,
    [`${EXPENSES}/exp-1`]: answer,
    '/api/suppliers': () => [supplier(), supplier({ id: 'sup-2', name: 'Électricité du Nord' })],
  });
  renderScreen(
    <>
      <ExpensesPage />
      <Toaster />
    </>,
  );
  return { sent, requested };
}

const press = async (name: string | RegExp) => userEvent.click(await named(userEvent, name));
const inWindow = () => within(screen.getByRole('dialog'));
const field = (label: string) => inWindow().getByLabelText(label);
const confirm = (name: string) => userEvent.click(inWindow().getByRole('button', { name }));

const SCHOOL = { timezone: 'Africa/Tunis' } as AuthTenant;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  signIn('SCHOOL_ADMIN');
  useAuthStore.setState({ tenant: SCHOOL });
  useToastStore.getState().clear();
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('the expenses', () => {
  it('say what was paid, to whom, how and by whom', async () => {
    open(expenses([expense({ method: 'cheque', reference: '0001234', notes: 'Craies' })]));

    const row = within(await screen.findByRole('table', { name: 'Dépenses' }))
      .getAllByRole('row')
      .at(-1);
    expect(row).toHaveTextContent('05/10/2026');
    expect(row).toHaveTextContent('Papeterie centrale');
    expect(row).toHaveTextContent('Chèque');
    expect(row).toHaveTextContent('Numéro du chèque : 0001234');
    expect(row).toHaveTextContent('Craies');
    expect(row).toHaveTextContent('Enregistrée par Sami Gharbi');
    expect(row).toHaveTextContent(/42,750\sTND/);
  });

  it('keep the name of a supplier that was deleted', async () => {
    open(expenses([expense({ isSupplierDeleted: true })]));

    expect(await screen.findByText('Papeterie centrale (supprimé)')).toBeInTheDocument();
  });

  it('are added up over all the pages, not only the one on screen', async () => {
    open({ ...expenses([expense()], 40), totalAmount: 1250.5 });

    expect(await screen.findByText(/^1\s250,500\sTND$/)).toBeInTheDocument();
    expect(screen.getByText('40 dépenses')).toBeInTheDocument();
  });

  it('are narrowed by the API, to a supplier and a period', async () => {
    const { requested } = open();
    await screen.findByRole('option', { name: 'Électricité du Nord' });
    await userEvent.selectOptions(screen.getByLabelText('Fournisseur'), 'Électricité du Nord');
    fireEvent.change(screen.getByLabelText('Depuis le'), { target: { value: '2026-10-01' } });

    await waitFor(() =>
      expect(requested).toContain(
        `${EXPENSES}?supplierId=sup-2&from=2026-10-01&page=1&pageSize=25`,
      ),
    );
  });

  it('leave the choice of a supplier beside the period, not on a line of its own', async () => {
    open();

    expect(await screen.findByLabelText('Fournisseur')).not.toHaveClass('w-full');
  });

  it('are not said to be missing when they could not be loaded', async () => {
    open(refuse(503));

    expect(await screen.findByText('Impossible de charger les dépenses.')).toBeInTheDocument();
    expect(screen.queryByText('Aucune dépense')).toBeNull();
  });
});

describe('a new expense', () => {
  async function fill() {
    await press('Nouvelle dépense');
    await userEvent.type(field('Catégorie'), 'Fournitures');
    await userEvent.type(field('Montant'), '42,75');
  }

  it('is of today at the school, and is sent once', async () => {
    const { sent } = open();
    await fill();
    await userEvent.selectOptions(field('Fournisseur'), 'Papeterie centrale');
    await userEvent.dblClick(inWindow().getByRole('button', { name: 'Enregistrer la dépense' }));

    expect(await screen.findByText('Dépense enregistrée.')).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: 'POST',
        path: EXPENSES,
        body: {
          category: 'Fournitures',
          amount: 42.75,
          paidAt: '2026-10-07',
          method: 'cash',
          supplierId: 'sup-1',
          reference: '',
          notes: '',
        },
      },
    ]);
  });

  it('cannot be of a day to come', async () => {
    const { sent } = open();
    await fill();
    fireEvent.change(field('Date'), { target: { value: '2026-10-08' } });
    await confirm('Enregistrer la dépense');

    expect(
      await inWindow().findByText("Choisissez aujourd'hui ou un jour passé."),
    ).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('says when its cash came out of no till', async () => {
    open(undefined, () => expense({ isInTill: false }));
    await fill();
    await confirm('Enregistrer la dépense');

    expect(
      await screen.findByText("Dépense enregistrée. Ces espèces ne sont sorties d'aucune caisse."),
    ).toBeInTheDocument();
  });

  it('is refused, and the window says why without losing what was typed', async () => {
    open(undefined, () => refuse(404, { code: 'SUPPLIER_NOT_FOUND' }));
    await fill();
    await confirm('Enregistrer la dépense');

    expect(await inWindow().findByText("La dépense n'est pas enregistrée.")).toBeInTheDocument();
    expect(field('Montant')).toHaveValue('42,75');
  });

  it('may be recorded or not when the connection is lost, and the window says so', async () => {
    open(undefined, () => {
      throw new TypeError('Failed to fetch');
    });
    await fill();
    await confirm('Enregistrer la dépense');

    expect(
      await inWindow().findByText(/^Nous ne savons pas si la dépense est enregistrée\./),
    ).toBeInTheDocument();
  });
});

describe('an expense that changes', () => {
  it('keeps its amount and its method, and only sends what changed', async () => {
    const { sent } = open(expenses([expense({ reference: 'BC-12' })]));
    await press(/^Modifier/);

    expect(inWindow().queryByLabelText('Montant')).toBeNull();
    expect(inWindow().queryByLabelText('Moyen de paiement')).toBeNull();
    expect(inWindow().getByText(/^Pour corriger le montant/)).toBeInTheDocument();
    await userEvent.clear(field('Référence'));
    await userEvent.selectOptions(field('Fournisseur'), 'Aucun fournisseur');
    await confirm('Enregistrer');

    expect(await screen.findByText('Dépense enregistrée.')).toBeInTheDocument();
    expect(sent).toEqual([
      { method: 'PATCH', path: `${EXPENSES}/exp-1`, body: { supplierId: '', reference: '' } },
    ]);
  });

  it('keeps a supplier that is no longer in the list', async () => {
    const gone = { supplierId: 'sup-9', supplierName: 'Librairie du Lac', isSupplierDeleted: true };
    const { sent } = open(expenses([expense(gone)]));
    await press(/^Modifier/);

    expect(field('Fournisseur')).toHaveDisplayValue('Librairie du Lac (supprimé)');
    await userEvent.type(field('Notes'), 'Payée en retard');
    await confirm('Enregistrer');
    await waitFor(() => expect(sent).toMatchObject([{ body: { notes: 'Payée en retard' } }]));
    expect(sent[0]!.body).not.toHaveProperty('supplierId');
  });
});

describe('an expense that is deleted', () => {
  it('gives its cash back to the till, once confirmed', async () => {
    const { sent } = open();
    await press(/^Supprimer/);
    expect(inWindow().getByText(/les espèces reviennent dans la caisse\.$/)).toBeInTheDocument();
    expect(sent).toEqual([]);
    await confirm('Supprimer la dépense');

    expect(await screen.findByText('Dépense supprimée.')).toBeInTheDocument();
    expect(sent).toEqual([{ method: 'DELETE', path: `${EXPENSES}/exp-1` }]);
  });

  it('is taken back by the direction only: whoever keeps the till asks for it', async () => {
    signIn('STAFF');
    useAuthStore.setState({ tenant: SCHOOL });
    open();
    await press(/^Modifier/);

    expect(inWindow().getByText(/demandez à la direction de supprimer la dépense/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Supprimer/, hidden: true })).toBeNull();
  });

  it('gives its cash to the till of today once its own is closed, and says so before', async () => {
    const { sent } = open(expenses([expense({ isTillClosed: true })]));
    await press(/^Supprimer/);
    expect(
      inWindow().getByText(/les espèces reviennent dans la caisse ouverte aujourd'hui\.$/),
    ).toBeInTheDocument();
    await confirm('Supprimer la dépense');

    expect(await screen.findByText('Dépense supprimée.')).toBeInTheDocument();
    expect(sent).toEqual([{ method: 'DELETE', path: `${EXPENSES}/exp-1` }]);
  });

  it('stays while no till can take its cash back, and the window says what to do', async () => {
    open(expenses([expense({ isTillClosed: true })]), () => refuse(409, { code: 'NO_OPEN_TILL' }));
    await press(/^Supprimer/);
    await confirm('Supprimer la dépense');

    expect(await inWindow().findByText("La dépense n'est pas supprimée.")).toBeInTheDocument();
    expect(inWindow().getByText(/Ouvrez une caisse, puis recommencez\.$/)).toBeInTheDocument();
  });
});

readsInArabic('the expenses', {
  role: 'SCHOOL_ADMIN',
  page: () => <ExpensesPage />,
  routes: {
    [EXPENSES]: () =>
      expenses([
        expense({
          category: 'لوازم',
          supplierName: 'المكتبة المركزية',
          isSupplierDeleted: true,
          recordedByName: 'سامي الغربي',
          isInTill: false,
        }),
      ]),
    '/api/suppliers': () => [supplier({ name: 'المكتبة المركزية' })],
  },
  open: async (user) => {
    // The one filled button of the page, beside its title.
    await user.click(document.querySelector('button.bg-primary')!);
    await user.click(document.querySelector('dialog button[type="submit"]')!);
    await waitFor(() => expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull());
  },
});
