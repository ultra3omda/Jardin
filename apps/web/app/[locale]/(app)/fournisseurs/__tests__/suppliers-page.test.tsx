import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { supplier } from '@/lib/api/__tests__/fake-till';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { useToastStore } from '@/lib/ui/use-toast';
import { chooseByPlace, named } from '@/lib/test-utils/row-menu';

import SuppliersPage from '../page';

const SUPPLIERS = '/api/suppliers';

function open(list: unknown = [supplier()], then: () => unknown = () => supplier()) {
  const sent: { method: string; path: string; body?: unknown }[] = [];
  const answer = (url: URL, init?: RequestInit) => {
    const { method = 'GET', body } = init ?? {};
    if (method === 'GET') return list;
    sent.push({ method, path: url.pathname, ...(body && { body: JSON.parse(String(body)) }) });
    return then();
  };
  fakeSchoolApi({ [SUPPLIERS]: answer, [`${SUPPLIERS}/sup-1`]: answer });
  renderScreen(
    <>
      <SuppliersPage />
      <Toaster />
    </>,
  );
  return sent;
}

const press = async (name: string | RegExp) => userEvent.click(await named(userEvent, name));
const inWindow = () => within(screen.getByRole('dialog'));
const field = (label: string) => inWindow().getByLabelText(label);
const confirm = (name: string) => userEvent.click(inWindow().getByRole('button', { name }));

beforeEach(() => {
  signIn('STAFF');
  useToastStore.getState().clear();
});
afterEach(closeSchool);

describe('the suppliers', () => {
  it('are listed with how to reach them', async () => {
    open([
      supplier({
        email: 'contact@papeterie.example',
        taxId: '1234567A',
        notes: 'Livre le mardi.',
      }),
    ]);

    const table = await screen.findByRole('table', { name: 'Fournisseurs' });
    expect(table).toHaveTextContent('Papeterie centrale');
    expect(table).toHaveTextContent('71 000 000');
    expect(table).toHaveTextContent('contact@papeterie.example');
    expect(table).toHaveTextContent('1234567A');
    expect(table).toHaveTextContent('Livre le mardi.');
  });

  it('are added with their name', async () => {
    const sent = open([]);
    await press('Nouveau fournisseur');
    await confirm('Ajouter le fournisseur');
    await waitFor(() => expect(field('Nom')).toHaveAttribute('aria-invalid', 'true'));
    expect(sent).toEqual([]);

    await userEvent.type(field('Nom'), 'Papeterie centrale');
    await confirm('Ajouter le fournisseur');
    expect(await screen.findByText('Fournisseur ajouté.')).toBeInTheDocument();
    expect(sent).toMatchObject([{ method: 'POST', body: { name: 'Papeterie centrale' } }]);
  });

  it('lose a phone number that is emptied', async () => {
    const sent = open();
    await press(/^Modifier/);
    await userEvent.clear(field('Téléphone'));
    await confirm('Enregistrer');

    expect(await screen.findByText('Fournisseur enregistré.')).toBeInTheDocument();
    expect(sent).toEqual([{ method: 'PATCH', path: `${SUPPLIERS}/sup-1`, body: { phone: '' } }]);
  });

  it('are left as they are when nothing was changed', async () => {
    const sent = open();
    await press(/^Modifier/);
    await confirm('Enregistrer');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent).toEqual([]);
    expect(screen.queryByText('Fournisseur enregistré.')).toBeNull();
  });

  it('say, before one is deleted, that its expenses keep its name', async () => {
    const sent = open();
    await press(/^Supprimer/);
    expect(
      inWindow().getByText(/Les 2 dépenses qui le concernent gardent son nom\.$/),
    ).toBeInTheDocument();
    await confirm('Supprimer le fournisseur');

    expect(await screen.findByText('Fournisseur supprimé.')).toBeInTheDocument();
    expect(sent).toEqual([{ method: 'DELETE', path: `${SUPPLIERS}/sup-1` }]);
  });

  it('say in the window why one is not deleted', async () => {
    open(undefined, () => refuse(404, { code: 'SUPPLIER_NOT_FOUND' }));
    await press(/^Supprimer/);
    await confirm('Supprimer le fournisseur');

    expect(await inWindow().findByText("Le fournisseur n'est pas supprimé.")).toBeInTheDocument();
  });

  it('are not said to be missing when they could not be loaded', async () => {
    open(refuse(503));

    expect(await screen.findByText('Impossible de charger les fournisseurs.')).toBeInTheDocument();
    expect(screen.queryByText('Aucun fournisseur')).toBeNull();
  });
});

readsInArabic('the suppliers', {
  role: 'SCHOOL_ADMIN',
  page: () => <SuppliersPage />,
  routes: { [SUPPLIERS]: () => [supplier({ name: 'المكتبة المركزية' })] },
  open: async (user) => {
    await chooseByPlace(user, -1);
  },
});
