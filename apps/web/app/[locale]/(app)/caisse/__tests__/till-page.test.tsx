import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { closure, movement, openTill } from '@/lib/api/__tests__/fake-till';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { useToastStore } from '@/lib/ui/use-toast';

import TillPage from '../page';

const TILL = '/api/cash-register';
const CURRENT = `${TILL}/current`;

type Answer = () => unknown;

/**
 * Opens the page on a till, or on none (`null`). A write answers `then`; what the page reads
 * afterwards is `after`. Returns what was sent.
 */
function open(till: unknown, then: Answer = () => ({}), after: unknown = till) {
  const sent: { path: string; body: unknown }[] = [];
  const write = (url: URL, init?: RequestInit) => {
    sent.push({ path: url.pathname, body: JSON.parse(String(init?.body)) });
    return then();
  };
  fakeSchoolApi({
    [CURRENT]: () => (sent.length === 0 ? till : after),
    [`${TILL}/open`]: write,
    [`${TILL}/till-1/movements`]: write,
    [`${TILL}/till-1/close`]: write,
  });
  renderScreen(
    <>
      <TillPage />
      <Toaster />
    </>,
  );
  return sent;
}

const press = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));
const inWindow = () => within(screen.getByRole('dialog'));
const field = (label: string) => inWindow().getByLabelText(label);
const confirm = (name: string) => userEvent.click(inWindow().getByRole('button', { name }));

async function retype(label: string, text: string) {
  await userEvent.clear(field(label));
  await userEvent.type(field(label), text);
}

beforeEach(() => {
  signIn('STAFF');
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
  useToastStore.getState().clear();
});
afterEach(closeSchool);

describe('an open till', () => {
  it('says who opened it, and adds up what came in and went out', async () => {
    open(openTill({ notes: 'Monnaie de la veille' }));

    expect(await screen.findByText(/^Ouverte le .* par Nadia Trabelsi$/)).toHaveTextContent(
      '5 oct. 2026',
    );
    expect(screen.getByText('Monnaie de la veille')).toBeInTheDocument();
    const summary = within(screen.getByRole('group', { name: 'Résumé de la caisse' }));
    for (const amount of [/^50,000\sTND$/, /^100,000\sTND$/, /^25,500\sTND$/, /^124,500\sTND$/]) {
      expect(summary.getByText(amount)).toBeInTheDocument();
    }
  });

  it('keeps apart what came in and what went out, with who recorded it', async () => {
    open(openTill());

    const rows = within(await screen.findByRole('table', { name: 'Mouvements' })).getAllByRole(
      'row',
    );
    expect(rows[0]).toHaveTextContent('EncaissementsDécaissements');
    const [, , received, spent, onPhone] = within(rows[1]!).getAllByRole('cell');
    expect(rows[1]).toHaveTextContent('Craies');
    expect(rows[1]).toHaveTextContent('Enregistré par Sami Gharbi');
    expect(received).toBeEmptyDOMElement();
    expect(spent).toHaveTextContent(/^25,500\sTND$/);
    // A phone shows one column of amounts: each says which way it went.
    expect(onPhone).toHaveTextContent(/^25,500\sTND ?Décaissement$/);
    expect(onPhone).toHaveClass('md:hidden');
  });

  it('is not said to be closed when it could not be loaded', async () => {
    open(refuse(503));

    expect(await screen.findByText('Impossible de charger la caisse.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ouvrir la caisse' })).toBeNull();
  });
});

describe('opening the till', () => {
  it('takes the float as people type it', async () => {
    const sent = open(null, () => openTill(), openTill());
    await press('Ouvrir la caisse');
    await userEvent.type(field("Fonds d'ouverture"), '100,5');
    await confirm('Ouvrir la caisse');

    expect(await screen.findByText('Caisse ouverte.')).toBeInTheDocument();
    expect(sent).toEqual([{ path: `${TILL}/open`, body: { openingFloat: 100.5 } }]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Clôturer la caisse' })).toBeInTheDocument();
  });

  it('asks for the float: an empty field is not an empty till', async () => {
    const sent = open(null);
    await press('Ouvrir la caisse');
    await confirm('Ouvrir la caisse');

    await waitFor(() => expect(field("Fonds d'ouverture")).toHaveAttribute('aria-invalid', 'true'));
    expect(sent).toEqual([]);
  });

  it('says in its window that somebody else has just opened one', async () => {
    open(null, () => refuse(409, { code: 'CASH_SESSION_ALREADY_OPEN' }));
    await press('Ouvrir la caisse');
    await userEvent.type(field("Fonds d'ouverture"), '0');
    await confirm('Ouvrir la caisse');

    expect(await inWindow().findByText("La caisse n'est pas ouverte.")).toBeInTheDocument();
  });
});

describe('adding a movement', () => {
  it('records it once, even when the button is pressed twice', async () => {
    const sent = open(openTill(), () => movement());
    await press('Ajouter un mouvement');
    await userEvent.selectOptions(field('Type de mouvement'), 'Décaissement');
    await userEvent.type(field('Montant'), '12,750');
    await userEvent.type(field('Libellé'), 'Craies');
    await userEvent.dblClick(inWindow().getByRole('button', { name: 'Ajouter le mouvement' }));

    expect(await screen.findByText('Mouvement ajouté.')).toBeInTheDocument();
    expect(sent).toEqual([
      {
        path: `${TILL}/till-1/movements`,
        body: { kind: 'EXPENSE', amount: 12.75, label: 'Craies' },
      },
    ]);
  });

  it('is refused on a till that was closed meanwhile, and the window says why', async () => {
    open(openTill(), () => refuse(409, { code: 'CASH_SESSION_CLOSED' }));
    await press('Ajouter un mouvement');
    await userEvent.type(field('Montant'), '5');
    await userEvent.type(field('Libellé'), 'Craies');
    await confirm('Ajouter le mouvement');

    expect(await inWindow().findByText("Le mouvement n'est pas ajouté.")).toBeInTheDocument();
    expect(field('Libellé')).toHaveValue('Craies');
  });
});

describe('closing the till', () => {
  it('says before the last button what closing settles for good, and sends nothing by itself', async () => {
    const sent = open(openTill());
    await press('Clôturer la caisse');

    expect(
      inWindow().getByText(
        'Une caisse clôturée ne se rouvre pas : ses mouvements et le montant compté ne changent plus.',
      ),
    ).toBeInTheDocument();
    // Opening the window is not closing the till: only its own button does, once the money is counted.
    expect(sent).toEqual([]);
    await confirm('Annuler');
    expect(sent).toEqual([]);
  });

  it('says that the count is right once the till is closed', async () => {
    const sent = open(openTill(), () => closure(), null);
    await press('Clôturer la caisse');
    await userEvent.type(field('Montant compté'), '124,5');
    expect(inWindow().getByText('Le compte est juste')).toBeInTheDocument();
    await confirm('Clôturer la caisse');

    expect(await screen.findByRole('dialog', { name: 'Caisse clôturée' })).toBeInTheDocument();
    expect(inWindow().getByText('Le compte est juste')).toBeInTheDocument();
    expect(sent).toEqual([{ path: `${TILL}/till-1/close`, body: { countedAmount: 124.5 } }]);

    await confirm('Fermer');
    expect(await screen.findByRole('button', { name: 'Ouvrir la caisse' })).toBeInTheDocument();
  });

  it('asks to explain a difference before it is sent', async () => {
    const short = closure({ countedAmount: 120, variance: -4.5 });
    const sent = open(openTill(), () => short, null);
    await press('Clôturer la caisse');
    await userEvent.type(field('Montant compté'), '120');
    expect(inWindow().getByText(/^Manquant : 4,500\sTND$/)).toBeInTheDocument();
    await confirm('Clôturer la caisse');

    await waitFor(() => expect(field('Note')).toHaveAttribute('aria-invalid', 'true'));
    expect(sent).toEqual([]);

    await userEvent.type(field('Note'), 'Billet déchiré');
    await confirm('Clôturer la caisse');
    expect(await screen.findByRole('dialog', { name: 'Caisse clôturée' })).toBeInTheDocument();
    expect(sent).toMatchObject([{ body: { countedAmount: 120, notes: 'Billet déchiré' } }]);
    expect(inWindow().getByText(/^Manquant : 4,500\sTND$/)).toBeInTheDocument();
  });

  it('tells about a payment recorded while the money was counted', async () => {
    const later = openTill({ liveExpected: 174.5, totalIncome: 150 });
    const refused = { code: 'VARIANCE_NOTE_REQUIRED', expected: 174.5, variance: -50 };
    open(openTill(), () => refuse(400, refused), later);
    await press('Clôturer la caisse');
    await userEvent.type(field('Montant compté'), '124,5');
    await confirm('Clôturer la caisse');

    expect(
      await inWindow().findByText(/le solde attendu est maintenant de 174,500\sTND\.$/),
    ).toBeInTheDocument();
    expect(await inWindow().findByText(/^Manquant : 50,000\sTND$/)).toBeInTheDocument();
    await retype('Montant compté', '174,5');
    expect(inWindow().getByText('Le compte est juste')).toBeInTheDocument();
  });
});

readsInArabic('the till', {
  role: 'SCHOOL_ADMIN',
  page: () => <TillPage />,
  routes: {
    [CURRENT]: () =>
      openTill({
        openedByName: 'نادية الطرابلسي',
        movements: [movement({ label: 'بيع لمجة', createdByName: 'سامي الغربي' })],
      }),
  },
  nothing: { [CURRENT]: () => null },
});
