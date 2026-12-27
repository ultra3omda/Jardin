import { useQuery } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { useEffect, useState, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { queryClient } from '@/lib/api/query-client';
import { fakeApi, jsonAnswer, noNetwork, sessionOf } from '@/lib/auth/__tests__/fake-api';
import { hardNavigate } from '@/lib/auth/navigation';
import type { AuthSessionResponse, AuthTenant, TenantType } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import fr from '@/messages/fr/index';

import { AppShellClient } from './app-shell-client';

const replace = vi.fn();

vi.mock('@/lib/auth/navigation', () => ({ hardNavigate: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => window.location.pathname }));
vi.mock('@/i18n/routing', () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => '/absences',
  Link: (props: ComponentProps<'a'>) => <a {...props} />,
}));

/** Loads and saves the way the roll call does: with its own `fetch`, and an effect on the token. */
function RollCall() {
  const token = useAuthStore((s) => s.accessToken);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('');
  useUnsavedChanges(note !== '');

  useEffect(() => setNote(''), [token]);

  async function save() {
    const headers = { Authorization: `Bearer ${token}` };
    const res = await fetch('/api/attendance/bulk', { method: 'POST', headers, body: note });
    setStatus(res.ok ? 'Appel enregistré' : `Erreur ${res.status}`);
  }

  return (
    <>
      <input aria-label="Remarque" value={note} onChange={(e) => setNote(e.target.value)} />
      <button onClick={() => void save()}>Enregistrer</button>
      <p>{status}</p>
    </>
  );
}

function openBackOffice(page = <RollCall />): void {
  render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      <AppShellClient>{page}</AppShellClient>
    </NextIntlClientProvider>,
  );
}

const button = (name: string) => screen.getByRole('button', { name });

/** The way out is under the name of the person, at the end of the top bar. */
async function signOutFromTheBar(): Promise<void> {
  const person = within(screen.getByRole('banner')).getByRole('button', { name: /Direction$/ });
  if (person.getAttribute('aria-expanded') === 'false') await userEvent.click(person);
  await userEvent.click(button('Se déconnecter'));
}

beforeEach(() => {
  window.history.replaceState(null, '', '/fr/absences');
  vi.mocked(hardNavigate).mockReset();
  replace.mockReset();
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  useAuthStore.getState().clear();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('a page of the back-office that loads', () => {
  it('opens with the session of the cookie', async () => {
    fakeApi();

    openBackOffice();
    expect(screen.getByRole('status')).toHaveTextContent('Chargement');

    expect(await screen.findByLabelText('Remarque')).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
  });

  it('says that the server is out of reach, keeps the session, and opens on a new try', async () => {
    const api = fakeApi();
    const works = api.refresh;
    api.refresh = async () => jsonAnswer(502, { code: 'UPSTREAM_UNAVAILABLE' });

    openBackOffice();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Klasso est injoignable');
    expect(alert).toHaveTextContent('Votre session est conservée');
    expect(hardNavigate).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();

    api.refresh = works;
    await userEvent.click(button('Réessayer'));

    expect(await screen.findByLabelText('Remarque')).toBeInTheDocument();
  });

  it('lets the person sign out when the server stays out of reach', async () => {
    const api = fakeApi();
    api.refresh = async () => jsonAnswer(502);
    openBackOffice();

    await userEvent.click(await screen.findByRole('button', { name: 'Se déconnecter' }));

    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith('/fr/login'));
    expect(api.to('/api/auth/logout')).toHaveLength(1);
  });

  it('leads to the login page, and back, when nobody is signed in', async () => {
    fakeApi().refresh = async () => jsonAnswer(401, { code: 'NO_SESSION' });

    openBackOffice();

    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith('/fr/login?next=%2Fabsences'));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the frame of a page', () => {
  it.each([
    ['demo-ecole', 1],
    ['ecole-les-oliviers', 0],
  ])('says in %s whether the school is a shared demo', async (slug, times) => {
    const session = sessionOf('fresh');
    fakeApi({ fresh: { ...session, tenant: { ...session.tenant!, slug } } });
    openBackOffice();
    await screen.findByLabelText('Remarque');
    expect(screen.queryAllByText(fr.demo.notice)).toHaveLength(times);
  });

  it('names the browser tab after the page', async () => {
    fakeApi();
    openBackOffice();
    await screen.findByLabelText('Remarque');
    expect(document.title).toBe('Absences et présences — Klasso');
  });

  it('lets the keyboard jump over the menu, right to the page', async () => {
    fakeApi();
    openBackOffice();
    const field = await screen.findByLabelText('Remarque');
    document.body.focus();

    await userEvent.tab();

    const skipLink = screen.getByRole('link', { name: 'Aller au contenu' });
    expect(skipLink).toHaveFocus();
    const page = document.querySelector(skipLink.getAttribute('href')!);
    expect(page).toBe(screen.getByRole('main'));
    expect(page).toContainElement(field);
    // Without it, the browser scrolls to the page but Tab goes on from the menu.
    expect(page).toHaveAttribute('tabindex', '-1');
  });
});

describe('what could not be read again', () => {
  const NOTICE = /La mise à jour a échoué/;
  let unpaid: () => Promise<string>;
  function Unpaid() {
    const { data } = useQuery({ queryKey: ['unpaid'], queryFn: () => unpaid(), retry: false });
    return <p>{data}</p>;
  }
  /** As when the person comes back to the tab. The screen hears of it a moment later. */
  const readAgain = () =>
    act(async () => {
      await queryClient.refetchQueries();
      await new Promise((heard) => setTimeout(heard, 0));
    });

  beforeEach(() => {
    unpaid = () => Promise.resolve('3 familles');
  });

  it('is said above the page', async () => {
    fakeApi();
    openBackOffice(<Unpaid />);
    await screen.findByText('3 familles');
    expect(screen.queryByText(NOTICE)).toBeNull();

    unpaid = () => Promise.reject(new TypeError('Failed to fetch'));
    await readAgain();

    expect(screen.getByText(NOTICE)).toBeInTheDocument();
  });

  it('is not said of the number on the bell, which no page shows', async () => {
    const api = fakeApi();
    api.answer = async () => jsonAnswer(200, { unreadCount: 2, items: [] });
    openBackOffice(<Unpaid />);
    await screen.findByText('3 familles');
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    api.answer = noNetwork;
    await readAgain();

    expect(screen.queryByText(NOTICE)).toBeNull();
  });
});

describe('the colours of a page', () => {
  const PAINT = '#tenant-brand-vars-client';
  const open = (session: Partial<AuthSessionResponse>) => {
    useAuthStore.getState().setSession({ ...sessionOf('fresh'), ...session });
    fakeApi();
    openBackOffice();
  };
  const agent = { id: 'agent', role: 'COMMERCIAL' } as AuthSessionResponse['user'];
  const schoolThatChose = (brand: AuthTenant['brand']) => ({
    tenant: { ...sessionOf('fresh').tenant!, brand },
  });

  it('are those of the school', () => {
    open(schoolThatChose({ primaryColor: '#7a30ff' }));

    expect(document.head.querySelector(PAINT)).toHaveTextContent('--primary:');
  });

  it('are those of Klasso when the school chose none, or one that cannot be painted', () => {
    open(schoolThatChose({ primaryColor: '#fff', secondaryColor: 'red;}</style><script>' }));

    expect(screen.getByLabelText('Remarque')).toBeInTheDocument();
    expect(document.head.querySelector(PAINT)).toHaveTextContent(':root { }');
  });

  it('are those of Klasso for its own people, even after somebody of a school', () => {
    open(schoolThatChose({ primaryColor: '#7a30ff' }));
    cleanup();

    open({ user: agent, tenant: null });

    expect(document.head.querySelector(PAINT)).toBeNull();
  });
});

describe('a page of primary schools', () => {
  const NOT_USED = "Un jardin d'enfants n'utilise pas cette page.";
  const open = (type: TenantType, address: string) => {
    window.history.replaceState(null, '', address);
    const session = sessionOf('fresh');
    useAuthStore.getState().setSession({ ...session, tenant: { ...session.tenant!, type } });
    fakeApi();
    openBackOffice();
  };

  it('tells a nursery that it is not one of theirs, and loads nothing', () => {
    open('KINDERGARTEN', '/fr/bulletins');

    expect(screen.getByRole('main')).toHaveTextContent(NOT_USED);
    expect(screen.queryByLabelText('Remarque')).toBeNull();
    const wayBack = within(screen.getByRole('main')).getByRole('link', { name: 'tableau de bord' });
    expect(wayBack).toHaveAttribute('href', '/dashboard');
  });

  it.each([
    ['KINDERGARTEN', '/fr/absences'],
    ['PRIMARY_SCHOOL', '/fr/bulletins'],
    ['MIXED', '/fr/bulletins'],
  ] as const)('leaves a %s its page %s', (type, address) => {
    open(type, address);

    expect(screen.getByLabelText('Remarque')).toBeInTheDocument();
    expect(screen.queryByText(NOT_USED, { exact: false })).toBeNull();
  });
});

describe('a page that stays open longer than a token lasts', () => {
  it('saves what was being typed, even from a screen with its own fetch', async () => {
    useAuthStore.getState().setSession(sessionOf('expired'));
    const api = fakeApi();
    openBackOffice();
    await userEvent.type(screen.getByLabelText('Remarque'), 'Lina en retard');

    await userEvent.click(button('Enregistrer'));

    expect(await screen.findByText('Appel enregistré')).toBeInTheDocument();
    expect(screen.getByLabelText('Remarque')).toHaveValue('Lina en retard');
    expect(api.to('/api/attendance/bulk').map(({ token, body }) => [token, body])).toContainEqual([
      'fresh',
      'Lina en retard',
    ]);
  });
});

describe('signing out', () => {
  it('asks first when something typed on the page would be lost', async () => {
    useAuthStore.getState().setSession(sessionOf('fresh'));
    fakeApi();
    openBackOffice();
    await userEvent.type(screen.getByLabelText('Remarque'), 'Lina en retard');

    await signOutFromTheBar();
    await userEvent.click(button('Rester'));
    expect(screen.getByLabelText('Remarque')).toHaveValue('Lina en retard');
    expect(hardNavigate).not.toHaveBeenCalled();

    await signOutFromTheBar();
    await userEvent.click(button('Quitter sans enregistrer'));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith('/fr/login'));
  });

  it('closes the session on the server and leaves nothing in the page', async () => {
    useAuthStore.getState().setSession(sessionOf('fresh'));
    const api = fakeApi();
    openBackOffice();
    queryClient.setQueryData(['students'], ['Lina']);

    await signOutFromTheBar();

    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith('/fr/login'));
    expect(api.to('/api/auth/logout')).toHaveLength(1);
    expect(api.to('/api/auth/refresh')).toHaveLength(0);
    expect(screen.queryByLabelText('Remarque')).toBeNull();
    expect(queryClient.getQueryData(['students'])).toBeUndefined();
  });

  it('says that the person is still signed in when the server cannot be told', async () => {
    useAuthStore.getState().setSession(sessionOf('fresh'));
    const api = fakeApi();
    const works = api.signOut;
    api.signOut = noNetwork;
    openBackOffice();

    await signOutFromTheBar();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Vous êtes toujours connecté sur cet appareil');
    expect(alert).toHaveTextContent('Vérifiez votre connexion internet');
    expect(screen.queryByLabelText('Remarque')).toBeNull();

    api.signOut = works;
    await userEvent.click(button('Se déconnecter'));

    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith('/fr/login'));
  });
});

describe('a school that has not been set up', () => {
  it('goes to the set-up assistant before anything else', async () => {
    const session = sessionOf('fresh');
    useAuthStore.getState().setSession({
      ...session,
      tenant: { ...session.tenant!, onboardingCompleted: false },
    });
    fakeApi();

    openBackOffice();

    expect(replace).toHaveBeenCalledWith('/onboarding');
    expect(screen.queryByLabelText('Remarque')).toBeNull();
  });
});
